/**
 * PATCH /api/me/onboarding { step, answers? }: `step` is where the person is now (the step after the one
 * just finished; "done" ends onboarding). Answers merge into the saved ones. Moving forward records
 * onboarding_step_completed for the step that was finished. Answers with the updated MeResponse.
 */
import { z } from "zod";
import { eq, isoNow, recordEvent, users } from "@strix/db";
import { ONBOARDING_STEPS, OnboardingAnswersSchema, OnboardingStepSchema } from "@strix/shared";
import { buildMe, onboardingAnswersOf, onboardingStepOf } from "@/lib/server/account";
import { json, readBody } from "@/lib/server/http";
import { withUser } from "@/lib/server/route";

const BodySchema = z.object({ step: OnboardingStepSchema, answers: OnboardingAnswersSchema.optional() });

export function PATCH(req: Request) {
  return withUser(req, async (user, db) => {
    const body = await readBody(req, BodySchema);
    const [row] = await db
      .select({ step: users.onboardingStep, answers: users.onboardingJson })
      .from(users)
      .where(eq(users.id, user.id));
    const before = onboardingStepOf(row?.step);
    const answers = { ...onboardingAnswersOf(row?.answers), ...(body.answers ?? {}) };
    await db
      .update(users)
      .set({ onboardingStep: body.step, onboardingJson: answers, updatedAt: isoNow() })
      .where(eq(users.id, user.id));
    if (ONBOARDING_STEPS.indexOf(body.step) > ONBOARDING_STEPS.indexOf(before)) {
      await recordEvent(db, user.id, "onboarding_step_completed", {
        step: before,
        next: body.step,
        ...(body.answers ? { answers: Object.keys(body.answers) } : {}),
      });
    }
    return json(await buildMe(db, user.id));
  });
}

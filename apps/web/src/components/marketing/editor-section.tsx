import { EditorMock } from "./editor-mock";
import { SectionTitle } from "./section-title";

export function EditorSection() {
  return (
    <section aria-labelledby="editor-title" className="relative mx-auto max-w-[1280px] px-5 py-24 sm:px-8 sm:py-36">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <SectionTitle id="editor-title" text="Change one scene. Keep the rest." className="max-w-[14ch]" />
        <p className="max-w-[30ch] pb-2 text-[17px] text-muted-foreground">Fix a line, re-stage a picture or swap the voice. Only what you touch is redone.</p>
      </div>
      <div className="mt-12 sm:mt-16">
        <EditorMock />
      </div>
    </section>
  );
}

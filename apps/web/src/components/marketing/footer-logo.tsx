"use client";

/**
 * Interactive particle-text Strix logo at the bottom of the footer, powered by React Bits <ParticleText />.
 */
import dynamic from "next/dynamic";

const ParticleText = dynamic(() => import("@/components/reactbits/ParticleText"), { ssr: false });

export function FooterLogo() {
  return (
    <div className="display relative h-[300px] w-full sm:h-[400px] lg:h-[500px]">
      <ParticleText
        text="STRIX"
        particleSize={3}
        density={4}
        color="#3d7bff"
        highlightColor="#86b4ff"
        highlightMode="motion"
        shape="circle"
        intro="gather"
        scatter={170}
        gatherDuration={1500}
        stagger={380}
        clickBurst
        burstStrength={1.1}
        pointerRepel={44}
        repelRadius={130}
        idleDrift={0.75}
        trigger="hover"
        fontSize="clamp(6rem, 32vw, 30rem)"
        fontWeight={600}
        fontFamily="inherit"
        glow
      />
    </div>
  );
}

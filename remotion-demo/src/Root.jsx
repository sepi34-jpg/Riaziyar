import React from "react";
import { Composition } from "remotion";

const Intro = () => (
  <div style={{
    flex: 1,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "column",
    background: "linear-gradient(135deg, #07152f, #24104a)",
    color: "white",
    fontFamily: "Arial, sans-serif"
  }}>
    <div style={{fontSize: 28, color: "#53e5ff", letterSpacing: 8}}>SPACE FOR DISCOVERY</div>
    <div style={{fontSize: 92, fontWeight: 800, marginTop: 24}}>REMOTION</div>
    <div style={{fontSize: 30, color: "#c5b8ff", marginTop: 18}}>Your first video starts here</div>
  </div>
);

export const RemotionRoot = () => (
  <>
    <Composition
      id="Intro"
      component={Intro}
      durationInFrames={300}
      fps={30}
      width={1920}
      height={1080}
    />
  </>
);

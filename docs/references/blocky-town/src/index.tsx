import React from 'react';
import {Composition, registerRoot} from 'remotion';
import {Test} from './Test';
import {HairLab} from './HairLab';
import {SetLab} from './SetLab';
import {DragonLab} from './DragonLab';
import {TownLab} from './TownLab';
import {WristLab} from './WristLab';
import {TimeTownLab} from './TimeTownLab';
import {TurtleLab} from './TurtleLab';
import {FaceLab} from './FaceLab';
import {TurtleTown, DURATION as TU_DUR, FPS as TU_FPS} from './TurtleTown';
import {TimeHand, DURATION as TH_DUR, FPS as TH_FPS} from './TimeHand';
import {EveryDragon, DURATION as ED_DUR, FPS as ED_FPS} from './EveryDragon';
import {Pfp} from './Pfp';
import {NewBody, DURATION as NB_DUR, FPS as NB_FPS} from './NewBody';
import {PowerWheel, DURATION, FPS as PW_FPS} from './PowerWheel';

const Root = () => (
  <>
    <Composition id="HairLab" component={HairLab} durationInFrames={6} fps={30} width={1080} height={1080} />
    <Composition id="NewBody" component={NewBody} durationInFrames={Math.ceil(NB_DUR * NB_FPS)} fps={NB_FPS} width={1080} height={1920} />
    <Composition id="Pfp" component={Pfp} durationInFrames={3} fps={30} width={1080} height={1080} />
    <Composition id="EveryDragon" component={EveryDragon} durationInFrames={Math.ceil(ED_DUR * ED_FPS)} fps={ED_FPS} width={1080} height={1920} />
    <Composition id="TimeHand" component={TimeHand} durationInFrames={Math.ceil(TH_DUR * TH_FPS)} fps={TH_FPS} width={1080} height={1920} />
    <Composition id="TurtleTown" component={TurtleTown} durationInFrames={Math.ceil(TU_DUR * TU_FPS)} fps={TU_FPS} width={1080} height={1920} />
    <Composition id="FaceLab" component={FaceLab} durationInFrames={1} fps={30} width={1080} height={1080} />
    <Composition id="TurtleLab" component={TurtleLab} durationInFrames={8} fps={30} width={1080} height={1920} />
    <Composition id="TimeTownLab" component={TimeTownLab} durationInFrames={8} fps={30} width={1080} height={1920} />
    <Composition id="WristLab" component={WristLab} durationInFrames={6} fps={30} width={1080} height={1920} />
    <Composition id="TownLab" component={TownLab} durationInFrames={8} fps={30} width={1080} height={1920} />
    <Composition id="DragonLab" component={DragonLab} durationInFrames={8} fps={30} width={1080} height={1920} />
    <Composition id="SetLab" component={SetLab} durationInFrames={12} fps={30} width={1080} height={1920} />
    <Composition id="PowerWheel" component={PowerWheel} durationInFrames={Math.ceil(DURATION * PW_FPS)} fps={PW_FPS} width={1080} height={1920} />
    <Composition id="Test" component={Test} durationInFrames={600} fps={30} width={1080} height={1920} />
  </>
);
registerRoot(Root);

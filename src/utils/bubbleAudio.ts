// Bridge & enhanced audio engine interface connecting legacy callers to ambientAudio
import { ambientAudio, AudioSettings } from "./ambientCompanionAudio";

class BubbleAudioEngineBridge {
  public setSoundEnabled(enabled: boolean) {
    ambientAudio.setMuted(!enabled);
  }

  public isSoundEnabled(): boolean {
    return ambientAudio.isSoundEnabled();
  }

  public playClick() {
    ambientAudio.playClick();
  }

  public playWindowZoom() {
    ambientAudio.playWindowZoom();
  }

  public playBubbleSnap() {
    ambientAudio.playBubbleSnap();
  }

  public playSpriteChirp() {
    ambientAudio.playBeeGentleBuzz();
  }

  public playBeeBuzz() {
    ambientAudio.playBeeGentleBuzz();
  }

  public playNectarDrop() {
    ambientAudio.playNectarChime();
  }

  public playWoodChip() {
    ambientAudio.playGnomeTool("chisel");
  }

  public playHammerTap() {
    ambientAudio.playGnomeTool("hammer");
  }

  public playSteamHiss() {
    ambientAudio.playGnomeClothRustle();
  }

  public playOilBuff() {
    ambientAudio.playGnomeTool("buff");
  }

  public playGnomeCelebrate() {
    ambientAudio.playCelebration();
  }

  public playLevelUp() {
    ambientAudio.playDiscovery();
  }

  public playLaserZap() {
    ambientAudio.playPortalOpen();
  }

  public playPortalWarp() {
    ambientAudio.playPortalOpen("left_to_right");
  }

  public playSacredFanfare() {
    ambientAudio.playDesignGenerate();
  }

  public playSaveSuccess() {
    ambientAudio.playDesignValidate();
  }

  public playBellChime() {
    ambientAudio.playNectarChime();
  }

  public playSuccessSparkle() {
    ambientAudio.playCelebration();
  }

  public playSingularityVortex() {
    ambientAudio.playEschatologySymphony();
  }

  public playAscensionRift() {
    ambientAudio.playEschatologySymphony();
  }
}

export const bubbleAudio = new BubbleAudioEngineBridge();
export { ambientAudio, type AudioSettings };

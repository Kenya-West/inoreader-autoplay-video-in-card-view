declare function GM_getValue<T>(key: string, fallback: T): T;
declare function GM_setValue(key: string, value: boolean | number): void;
declare function GM_registerMenuCommand(label: string, action: () => void, options: { id?: string | number }): string | number;

export function setupAudio(currentPlayer: () => HTMLVideoElement | undefined) {
  let sound = GM_getValue("sound", true);
  let volume = GM_getValue("volume", 65);
  let soundMenu: string | number | undefined;
  let volumeMenu: string | number | undefined;

  function updateSoundMenu() {
    soundMenu = GM_registerMenuCommand(sound ? "Turn autoplay sound off" : "Turn autoplay sound on", () => {
      sound = !sound;
      GM_setValue("sound", sound);
      const player = currentPlayer();
      if (player) player.muted = !sound;
      updateSoundMenu();
    }, { id: soundMenu });
  }

  function updateVolumeMenu() {
    volumeMenu = GM_registerMenuCommand(`Set autoplay volume (${volume}%)…`, () => {
      const input = prompt("Autoplay volume (0–100%)", String(volume))?.trim();
      if (input === undefined) return;
      if (!/^\d+$/.test(input) || Number(input) > 100) {
        alert("Enter a whole number from 0 to 100.");
        return;
      }
      volume = Number(input);
      GM_setValue("volume", volume);
      const player = currentPlayer();
      if (player) player.volume = volume / 100;
      updateVolumeMenu();
    }, { id: volumeMenu });
  }

  updateSoundMenu();
  updateVolumeMenu();
  return (player: HTMLVideoElement) => {
    player.volume = volume / 100;
    player.muted = !sound;
  };
}

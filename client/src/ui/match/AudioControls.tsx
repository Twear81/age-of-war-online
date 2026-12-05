import { useState } from "preact/hooks";
import { settings, updateSettings } from "../../app/settings";
import { Icon } from "../icons";

/** Musique et bruitages : coupure rapide (touches visibles) et volumes. */
export function AudioControls() {
  const s = settings.value;
  const [open, setOpen] = useState(false);
  return (
    <div class="audio" data-ui>
      {open ? (
        <div class="panel audio-panel">
          <label>
            Musique
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={s.musicVolume}
              onInput={(e) => updateSettings({ musicVolume: Number(e.currentTarget.value) })}
            />
          </label>
          <label>
            Bruitages
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={s.sfxVolume}
              onInput={(e) => updateSettings({ sfxVolume: Number(e.currentTarget.value) })}
            />
          </label>
        </div>
      ) : null}
      <button
        type="button"
        class={`icon-btn ${s.musicMuted ? "off" : ""}`}
        aria-pressed={!s.musicMuted}
        aria-label="Musique"
        onClick={() => updateSettings({ musicMuted: !s.musicMuted })}
      >
        <Icon.music size={20} />
      </button>
      <button
        type="button"
        class={`icon-btn ${s.sfxMuted ? "off" : ""}`}
        aria-pressed={!s.sfxMuted}
        aria-label="Bruitages"
        onClick={() => updateSettings({ sfxMuted: !s.sfxMuted })}
      >
        {s.sfxMuted ? <Icon.mute size={20} /> : <Icon.sound size={20} />}
      </button>
      <button
        type="button"
        class={`icon-btn ${open ? "active" : ""}`}
        aria-expanded={open}
        aria-label="Volumes"
        onClick={() => setOpen(!open)}
      >
        <span class="icon-text">Vol.</span>
      </button>
    </div>
  );
}

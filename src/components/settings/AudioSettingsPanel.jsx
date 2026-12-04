import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { setAiTurnSfx, setMusicVolume, setSfxVolume, useAudioSettings } from '@/game/audioSettings';
import { playSfx } from '@/game/sfx';

function AudioRow({ label, hint, value, onChange, onCommit }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">{label}</p>
        <p className="font-mono text-[11px] font-semibold tabular-nums text-foreground">{value}%</p>
      </div>
      <Slider
        className="mt-2.5"
        value={[value]}
        max={100}
        step={5}
        aria-label={label}
        onValueChange={([next]) => onChange(next)}
        onValueCommit={onCommit}
      />
      {hint && <p className="mt-1.5 font-mono text-[9px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Music and effects levels, shared by the Settings page and the pause menu. */
export default function AudioSettingsPanel() {
  const { musicVolume, sfxVolume, aiTurnSfx } = useAudioSettings();

  return (
    <div className="space-y-5">
      <AudioRow
        label="Music"
        value={musicVolume}
        onChange={setMusicVolume}
        onCommit={(value) => {
          if (value === 0) playSfx('click');
        }}
        hint={musicVolume === 0 ? 'Music is muted.' : undefined}
      />
      <AudioRow
        label="Sound effects"
        value={sfxVolume}
        onChange={setSfxVolume}
        onCommit={() => playSfx('click')}
        hint={sfxVolume === 0 ? 'Effects are muted.' : undefined}
      />

      <div className="flex items-center justify-between gap-3 border-t border-border/60 pt-4">
        <div>
          <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">AI turn sounds</p>
          <p className="mt-1 font-mono text-[9px] text-muted-foreground">Play effects while the bot takes its turn.</p>
        </div>
        <Switch checked={aiTurnSfx} onCheckedChange={setAiTurnSfx} aria-label="AI turn sounds" />
      </div>
    </div>
  );
}
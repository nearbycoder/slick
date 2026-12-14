# Sound and music

Preview audio in Studio, trigger a sound from game logic or generate the complete sound bank from OIL.

## Play a sound

Open a blank project. Select **OIL**, replace the starter code and save the following script. Press **Play** and tap Jump. You should hear middle C once for each press.

```oil
fn on_start() -> unit needs { native } {
    let key = create(1, PLAYER, ORIGIN, ORIGIN, ORIGIN);
}

fn on_step() -> unit needs { native } {
    if pressed(JUMP) {
        sound(10)
    }
}
```

`sound(10)` queues the tenth entry in this project’s audio list. An empty project starts with nine effects followed by Note C. Comet Courier has its own shorter list, so a given slot can play a different sound there.

## Preview and import

1. In Studio, select **Beat’s Big Hop** to see the complete built-in bank.
2. Open **Audio** in the Inspector, choose a clip and press **Listen**. Use **WAV** to save the selected sound.
3. Use **Import assets** to add a local audio file. WAV, MP3, OGG, M4A, FLAC and AAC depend on browser support. Choose a file the target device can decode.
4. Use the new clip’s one-based position with `sound`. Save the project to keep the imported data with the other assets.

The built-in platform controller uses slot 1 for Jump and slot 2 for Land. Keep that order in a platform project.

## Built-in bank

| Bank IDs | Sounds |
| --- | --- |
| 1–3 | Jump, Land, Spring |
| 4–6 | Stomp, Hit, Fall |
| 7–9 | Checkpoint, Finish, Click |
| 10–17 | C, D, E, F, G, A, B and high C |
| 18–19 | Clover Run and Windmill Heights music |

Bank IDs select synthesized clips. A project’s audio list maps its own slot numbers to these IDs or to imported files. The two full courses loop their backing tracks through the mixer. A script call to `sound` starts a single playback.

## Render WAV files

```sh
./slick audio
```

This builds the bank in native OIL and writes 19 mono, 16-bit PCM WAV files at 24 kHz to `dist/audio/`. On Windows, run `.\slick.cmd audio` in PowerShell.

## Change the sound

[The synthesizer](../engine/synth.oil) generates waveforms and envelopes. [The score](../examples/beat/music.oil) defines pitches and patterns. [The mixer](../host/audio.js) sends samples to Web Audio, manages volume and loops the course tracks.

A game can queue up to 32 sound events in a frame. Call `sound` when something changes, such as collecting an item, to avoid starting a new copy every tick.

> If the page is silent, click or tap the game once, then check its speaker button and the device volume. Browsers may wait for interaction before allowing playback.

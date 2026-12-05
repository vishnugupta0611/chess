"use client";
import { useEffect, useState } from "react";
import { api, message } from "./client";
export function Preferences() {
  const [v, set] = useState({
      tone: "clean",
      adult: false,
      captions: true,
      sound: true,
      voice: false,
      volume: 0.5,
    }),
    [note, say] = useState("");
  useEffect(() => {
    api("auth/me")
      .then((p) => set((old) => ({ ...old, ...p.preferences })))
      .catch((e) => say(message(e)));
  }, []);
  return (
    <form
      className="fields panel"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await api(
            "preferences",
            {
              tone: v.tone,
              adult: v.adult,
              captions: v.captions,
              sound: v.sound,
              voice: v.voice,
              volume: v.volume,
            },
            "PUT",
          );
          say("Preferences saved.");
        } catch (e) {
          say(message(e));
        }
      }}
    >
      <h2>Table settings</h2>
      <label>
        Commentary
        <select
          value={v.tone}
          onChange={(e) => set({ ...v, tone: e.target.value })}
        >
          <option value="clean">Seedhi chess</option>
          <option value="light">Thodi bakchodi</option>
          <option value="full">Poori bakchodi (18+)</option>
        </select>
      </label>
      {v.tone === "full" && (
        <label className="inline">
          <input
            type="checkbox"
            required
            checked={v.adult}
            onChange={(e) => set({ ...v, adult: e.target.checked })}
          />
          I’m 18+ and choose explicit commentary.
        </label>
      )}
      <label className="inline">
        <input
          type="checkbox"
          checked={v.captions}
          onChange={(e) => set({ ...v, captions: e.target.checked })}
        />
        Show commentary captions
      </label>
      <label className="inline">
        <input
          type="checkbox"
          checked={v.sound}
          onChange={(e) => set({ ...v, sound: e.target.checked })}
        />
        Enable move sounds after interacting with the board
      </label>
      <label>
        <span>
          <input
            type="checkbox"
            checked={v.voice}
            onChange={(e) => set({ ...v, voice: e.target.checked })}
          />{" "}
          Play recorded lines when available
        </span>
      </label>
      <label>
        Volume
        <input
          type="range"
          min="0"
          max="1"
          step=".1"
          value={v.volume}
          onChange={(e) => set({ ...v, volume: Number(e.target.value) })}
        />
      </label>
      <button>Save settings</button>
      <p role="status">{note}</p>
    </form>
  );
}

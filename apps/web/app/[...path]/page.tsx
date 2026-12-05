import { notFound } from "next/navigation";
import { articles, Info } from "../../components/info";
import { Recovery } from "../../components/recovery";
import { Shared } from "../../components/result";
import { Play } from "../../components/play";
import { Puzzles } from "../../components/puzzles";
import { GameView } from "../../components/game";
import { Library } from "../../components/library";
import { Guide } from "../../components/guide";
type Props = { params: Promise<{ path: string[] }> };
export async function generateMetadata({ params }: Props) {
  const { path } = await params;
  return {
    title:
      path[0] === "game"
        ? "Game table"
        : path
            .filter((_, i) => !["room", "share"].includes(path[0]) || i === 0)
            .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
            .join(" · "),
    ...(["play", "learn", "leaderboard", ...Object.keys(articles)].includes(
      path[0],
    )
      ? { alternates: { canonical: "/" + path.join("/") } }
      : {}),
    robots: {
      index: [
        "play",
        "learn",
        "leaderboard",
        ...Object.keys(articles),
      ].includes(path[0]),
      follow: true,
    },
  };
}
export default async function Route({ params }: Props) {
  const { path } = await params;
  const [p, s, extra] = path;
  if(p==="puzzles"&&!s)return <Puzzles/>;
  if (path.length > 3) notFound();
  if (p === "play" && !extra && (!s || ["bot", "friend", "random"].includes(s)))
    return <Play mode={s || ""} />;
  if (!s && Object.hasOwn(articles, p)) return <Info slug={p} />;
  if (!s && ["verify-email", "forgot-password", "reset-password"].includes(p))
    return (
      <main className="narrow">
        <Recovery mode={p} />
      </main>
    );
  if (p === "share" && s && !extra) return <Shared token={s} />;
  if (p === "room" && s && !extra) return <Play mode="friend" invite={s} />;
  if (p === "game" && s && (!extra || extra === "review"))
    return <GameView id={s} review={extra === "review"} />;
  if (
    p === "learn" &&
    !extra &&
    (!s || ["pieces", "board", "rules"].includes(s))
  )
    return <Guide slug={s} />;
  if (
    !s &&
    [
      "profile",
      "settings",
      "login",
      "register",
      "history",
      "leaderboard",
    ].includes(p)
  )
    return <Library page={p} />;
  notFound();
}

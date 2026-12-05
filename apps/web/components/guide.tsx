import Link from "next/link";
import { Lesson, type Exercise } from "./lesson";
const chapters = [
  {
    slug: "pieces",
    name: "Gotiyaan pehchaan.",
    intro:
      "Chhe pieces, chhe andaaz. Rook, bishop aur queen ka raasta blocked ho toh rukna padega. Knight sabke upar se koodta hai. Apni goti pe koi nahi utar sakta.",
    cards: [
      [
        "Pawn · Sainik",
        "Pawn seedha aage chalta hai, par maarta tirchha hai. Shuruaat mein do khaali squares aage ja sakta hai.",
        "e2 ke pawn ko do kadam aage chalao.",
        "",
        "e2e4",
      ],
      [
        "Rook · Haathi",
        "Rook seedhi line ka boss hai: jitni door raasta khaali ho, utna chalega.",
        "a1 ka rook a6 tak le jao.",
        "7k/8/8/8/8/8/8/R3K3 w - - 0 1",
        "a1a6",
      ],
      [
        "Knight · Ghoda",
        "Ghoda L banata hai: do kadam ek taraf, phir ek sideways. Baaki gotiyon ke upar se kood sakta hai.",
        "Ghode ko g1 se f3 par kudao.",
        "",
        "g1f3",
      ],
      [
        "Bishop · Oont",
        "Bishop tirchha chalta hai aur hamesha ek hi rang ke squares par rehta hai.",
        "c1 bishop ko g5 le jao.",
        "7k/8/8/8/8/8/8/2B1K3 w - - 0 1",
        "c1g5",
      ],
      [
        "Queen · Rani",
        "Rani seedha bhi aur tirchha bhi chalti hai. Free mein mat baant dena.",
        "d1 ki rani d5 le jao.",
        "7k/8/8/8/8/8/8/3QK3 w - - 0 1",
        "d1d5",
      ],
      [
        "King · Raja",
        "Raja kisi bhi taraf ek safe square chalta hai. Checkmate hote hi game khatam; raja capture nahi hota.",
        "Raja ko e1 se f2 le jao.",
        "7k/8/8/8/8/8/8/4K3 w - - 0 1",
        "e1f2",
      ],
    ],
  },
  {
    slug: "board",
    name: "Board samajh lo.",
    intro:
      "8 files, 8 ranks, 64 squares. Apne right corner par light square rakho. Rani apne rang par, raja e-file par. Pehli chaal White ki.",
    cards: [
      [
        "Centre pe kabza",
        "e aur d pawns centre sambhalte hain aur bishops ke liye raasta kholte hain.",
        "d2 se d4 chalo.",
        "",
        "d2d4",
      ],
      [
        "Check se bachao",
        "Check mein raja ko safe square le jao, attack block karo, ya attacker ko safely maaro.",
        "Raja ko e-file ke rook se bachakar f1 le jao.",
        "4r2k/8/8/8/8/8/8/4K3 w - - 0 1",
        "e1f1",
      ],
      [
        "Checkmate",
        "Check ka koi legal bachav nahi toh checkmate. Raja check mein nahi aur legal chaal nahi, toh stalemate.",
        "Rani ko g7 par rakho, jahan raja uski raksha karega.",
        "7k/8/5KQ1/8/8/8/8/8 w - - 0 1",
        "g6g7",
      ],
    ],
  },
  {
    slug: "rules",
    name: "Ab asli game shuru.",
    intro:
      "Raja ko castle karke bachao, en passant seekho aur promotion choose karo. Pieces jaldi nikalo aur har chaal par opponent ki dhamki dekho.",
    cards: [
      [
        "Kingside castling",
        "Raja aur rook pehle nahi chale hone chahiye. Raasta khaali ho; raja check mein, attacked square se hote hue ya attacked square par castle nahi kar sakta.",
        "Raja ko e1 se g1 le jao.",
        "4k3/8/8/8/8/8/8/4K2R w K - 0 1",
        "e1g1",
      ],
      [
        "En passant",
        "Saath wala dushman pawn do kadam badhe toh turant agli chaal par use aise maar sakte ho jaise woh ek hi kadam chala ho.",
        "e5 se d6 par en passant maaro.",
        "4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2",
        "e5d6",
      ],
      [
        "Promotion",
        "Aakhri rank par pawn queen, rook, bishop ya knight ban sakta hai. Rani board par ho tab bhi nayi queen choose kar sakte ho.",
        "a7 se a8 jao aur knight choose karo.",
        "7k/P7/8/8/8/8/8/4K3 w - - 0 1",
        "a7a8n",
      ],
    ],
  },
];
export function Guide({ slug }: { slug?: string }) {
  const index = chapters.findIndex((c) => c.slug === slug),
    c = chapters[index];
  if (!c)
    return (
      <main>
        <p className="kicker">THE BAKCHOD GUIDE</p>
        <h1>Chess seekh, phir bhid.</h1>
        <div className="cards">
          {chapters.map((c, i) => (
            <Link key={c.slug} className="card" href={"/learn/" + c.slug}>
              <p className="meta">CHAPTER {i + 1}</p>
              <h2>{c.name}</h2>
              <p>{c.intro}</p>
            </Link>
          ))}
        </div>
      </main>
    );
  const cards: Exercise[] = c.cards.map(([title, text, task, fen, move]) => ({
    title,
    text,
    task,
    fen: fen || undefined,
    move,
  }));
  return (
    <main>
      <p className="kicker">CHAPTER {index + 1} / 3</p>
      <h1>{c.name}</h1>
      <p className="lede">{c.intro}</p>
      {index === 1 && (
        <p>
          Start with rooks in the corners, then knights and bishops, with eight
          pawns in front. White’s queen starts on d1 and Black’s on d8. A pinned
          piece cannot legally uncover an attack on its own king.
        </p>
      )}
      {index === 2 && (
        <p>
          A useful material estimate is pawn 1, knight or bishop 3, rook 5 and
          queen 9. Position matters too. Three repeated positions or 50 moves
          per side without a pawn move or capture allow a draw claim. Five
          repetitions or 75 such moves end the game automatically, with
          checkmate taking precedence.
        </p>
      )}
      <Lesson
        cards={cards}
        chapter={index + 1}
        next={
          index < 2
            ? "/learn/" + chapters[index + 1].slug
            : "/play/bot?lesson=complete"
        }
      />
    </main>
  );
}

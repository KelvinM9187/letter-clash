"use client";
import { motion } from "framer-motion";
import Link from "next/link";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";

const tile = "grid h-12 w-12 place-items-center rounded-xl text-2xl font-black";

function Step({ n, title, children, art }: { n: number; title: string; children: React.ReactNode; art: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ delay: n * 0.05 }}
      className="glass flex flex-col gap-4 rounded-3xl p-5 sm:flex-row sm:items-center"
    >
      <div className="flex min-h-24 shrink-0 items-center justify-center rounded-2xl bg-ink-900/60 p-4 sm:w-56">{art}</div>
      <div>
        <div className="text-xs font-black uppercase tracking-[0.3em] text-grape-light">Step {n}</div>
        <h3 className="mt-1 text-xl font-black">{title}</h3>
        <p className="mt-1 text-sm leading-relaxed text-white/65">{children}</p>
      </div>
    </motion.div>
  );
}

export function HowToPlay() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-gradient text-4xl font-black">How to play</h1>
      <p className="text-white/65">Two players. Two secret letters. One race to find the word.</p>

      <Step
        n={1}
        title="Pick a secret letter"
        art={
          <div className="flex items-center gap-3">
            <div className="flex flex-col items-center gap-1">
              <Avatar avatar="fox" size={36} ring="p1" />
              <div className={`${tile} tile-hot`}>?</div>
            </div>
            <span className="text-white/40">+</span>
            <div className="flex flex-col items-center gap-1">
              <Avatar avatar="penguin" size={36} ring="p2" />
              <div className={`${tile} tile-cool`}>?</div>
            </div>
          </div>
        }
      >
        Player 1 picks the <b className="text-grape-light">first</b> letter. Player 2 picks the <b className="text-cyan">last</b> letter. Nobody
        can see the other&apos;s choice.
      </Step>

      <Step
        n={2}
        title="Reveal!"
        art={
          <div className="flex items-center gap-2">
            <div className={`${tile} tile-hot`}>B</div>
            <span className="tracking-[0.3em] text-white/50">___</span>
            <div className={`${tile} tile-cool`}>T</div>
          </div>
        }
      >
        When both letters are locked in (or time runs out), they&apos;re revealed at the same moment on both screens.
      </Step>

      <Step
        n={3}
        title="Race to find a word"
        art={
          <div className="flex flex-wrap justify-center gap-1.5 text-sm font-black">
            {["BAT", "BOAT", "BEST", "BRIGHT"].map((w) => (
              <span key={w} className="rounded-lg bg-mint/15 px-2 py-1 text-mint">
                {w} ✓
              </span>
            ))}
          </div>
        }
      >
        Type any real English word that starts and ends with those letters (at least 2 letters). You have 15 seconds. Wrong guesses are
        fine — keep trying!
      </Step>

      <Step
        n={4}
        title="First valid word wins"
        art={
          <div className="flex items-center gap-3">
            <Avatar avatar="fox" size={48} ring="winner" />
            <span className="text-3xl font-black text-sun">+1</span>
          </div>
        }
      >
        The server checks every word and decides who was first. Win a round for 1 point. No word in time? It&apos;s a draw. First to 5 points
        (or the host&apos;s choice) wins the match.
      </Step>

      <Link href="/" className="contents">
        <Button size="xl" className="mt-2">
          Let&apos;s play
        </Button>
      </Link>
    </div>
  );
}

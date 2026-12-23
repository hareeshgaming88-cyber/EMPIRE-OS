"use client";

import React, { useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  renderCanvas,
  ShineBorder,
  TypeWriter,
} from "@/components/ui/hero-designali";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

export function Hero() {
  const talkAbout = [
    "Graphic Design",
    "Branding",
    "Web Design",
    "Web Develop",
    "Marketing",
    "UI UX",
    "Social Media",
  ];

  useEffect(() => {
    // Delay slightly to ensure canvas DOM element is mounted
    const timer = setTimeout(() => {
      renderCanvas();
    }, 50);
    return () => clearTimeout(timer);
  }, []);

  return (
    <main className="relative overflow-hidden w-full min-h-[680px] bg-slate-950 text-slate-100 rounded-2xl border border-white/10 shadow-2xl">
      <section id="home" className="relative z-10 py-12">
        <div className="absolute inset-0 max-md:hidden top-[400px] -z-10 h-[400px] w-full bg-transparent bg-[linear-gradient(to_right,#57534e_1px,transparent_1px),linear-gradient(to_bottom,#57534e_1px,transparent_1px)] bg-[size:3rem_3rem] opacity-20 [mask-image:radial-gradient(ellipse_80%_50%_at_50%_0%,#000_70%,transparent_110%)] dark:bg-[linear-gradient(to_right,#a8a29e_1px,transparent_1px),linear-gradient(to_bottom,#a8a29e_1px,transparent_1px)]"></div>
        <div className="flex flex-col items-center justify-center px-6 text-center">
          <div className="mb-6 mt-4 sm:justify-center md:mb-4 md:mt-12">
            <div className="relative flex items-center rounded-full border border-white/20 bg-slate-900/80 px-3 py-1 text-xs text-slate-300">
              Introducing Dicons.
              <Link
                href="/products/dicons"
                rel="noreferrer"
                className="ml-1 flex items-center font-semibold text-cyan-400 hover:text-cyan-300"
              >
                <div
                  className="absolute inset-0 hover:font-semibold flex"
                  aria-hidden="true"
                />
                Explore <span aria-hidden="true">&rarr;</span>
              </Link>
            </div>
          </div>

          <div className="mx-auto max-w-5xl">
            <div className="relative mx-auto h-full bg-slate-900/60 border border-rose-500/40 rounded-2xl py-12 p-6 backdrop-blur-md shadow-[0_0_50px_rgba(244,63,94,0.15)] [mask-image:radial-gradient(800rem_96rem_at_center,white,transparent)]">
              <h1 className="flex flex-col text-center text-4xl sm:text-6xl lg:text-7xl font-semibold leading-tight tracking-tight">
                <Plus
                  strokeWidth={4}
                  className="text-rose-500 absolute -left-5 -top-5 h-8 w-8 sm:h-10 sm:w-10"
                />
                <Plus
                  strokeWidth={4}
                  className="text-rose-500 absolute -bottom-5 -left-5 h-8 w-8 sm:h-10 sm:w-10"
                />
                <Plus
                  strokeWidth={4}
                  className="text-rose-500 absolute -right-5 -top-5 h-8 w-8 sm:h-10 sm:w-10"
                />
                <Plus
                  strokeWidth={4}
                  className="text-rose-500 absolute -bottom-5 -right-5 h-8 w-8 sm:h-10 sm:w-10"
                />
                <span>
                  Your complete platform for the{" "}
                  <span className="text-rose-500 font-bold">Design.</span>
                </span>
              </h1>
              <div className="flex items-center mt-4 justify-center gap-1.5">
                <span className="relative flex h-3 w-3 items-center justify-center">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400"></span>
                </span>
                <p className="text-xs text-emerald-400 font-mono tracking-wider">Available Now</p>
              </div>
            </div>

            <h2 className="mt-8 text-xl sm:text-2xl font-medium">
              Welcome to my creative playground! I&#39;m{" "}
              <span className="text-rose-500 font-bold">Ali </span>
            </h2>

            <p className="text-slate-300/80 py-4 text-sm sm:text-base max-w-2xl mx-auto">
              I craft enchanting visuals for brands, and conjure design
              resources to empower others. I am an expert in design like{" "}
              <span className="text-cyan-400 font-semibold inline-block min-w-[140px]">
                <TypeWriter strings={talkAbout} />
              </span>
              .
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 mt-2">
              <Link href="/graphic">
                <ShineBorder
                  borderWidth={2}
                  className="border cursor-pointer h-auto w-auto p-1.5 bg-white/5 backdrop-blur-md dark:bg-black/20"
                  color={["#FF007F", "#39FF14", "#00FFFF"]}
                >
                  <Button className="w-full rounded-xl bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 text-white font-semibold shadow-lg">
                    Start Posting
                  </Button>
                </ShineBorder>
              </Link>
              <Link href="https://cal.com/aliimam/designali" target="_blank" rel="noopener noreferrer">
                <Button className="rounded-xl border-white/20 hover:bg-white/10 text-slate-100" variant="outline">
                  Book a call
                </Button>
              </Link>
            </div>
          </div>
        </div>
        <canvas
          className="pointer-events-none absolute inset-0 mx-auto w-full h-full"
          id="canvas"
        ></canvas>
      </section>
      
      {/* High-res stock background image */}
      <Image
        width={1512}
        height={550}
        className="absolute left-1/2 top-0 -z-10 -translate-x-1/2 object-cover opacity-30 pointer-events-none"
        src="https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=1600&auto=format&fit=crop&q=80"
        alt="Hero Background Graphic"
        role="presentation"
        priority
      />
    </main>
  );
}

export default Hero;

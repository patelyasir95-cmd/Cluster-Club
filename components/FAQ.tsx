"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import faqsData from "@/content/faqs.json";

const faqs: { q: string; a: string }[] = faqsData.items;

export default function FAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <section className="py-24 lg:py-32 bg-[#1C0A00]">
      <div className="max-w-7xl mx-auto px-6 lg:px-12">
        <h2
          className="text-white text-4xl md:text-5xl lg:text-6xl font-black uppercase leading-none mb-12"
          style={{ fontFamily: "'Fredoka One', 'Space Grotesk', sans-serif" }}
        >
          Cluster Club FAQs
        </h2>
        <div className="divide-y divide-white/10">
            {faqs.map((faq, i) => (
              <div key={i} className="py-5">
                <button
                  onClick={() => setOpenIndex(openIndex === i ? null : i)}
                  className="w-full flex items-start justify-between gap-4 text-left group"
                >
                  <span
                    className="text-white font-bold text-base group-hover:text-[#E8771A] transition-colors"
                    style={{ fontFamily: "'Fredoka One', 'Space Grotesk', sans-serif" }}
                  >
                    {faq.q}
                  </span>
                  <span className="text-white text-xl font-light mt-0.5 flex-shrink-0 transition-transform duration-300" style={{ transform: openIndex === i ? "rotate(45deg)" : "rotate(0deg)" }}>
                    +
                  </span>
                </button>
                <AnimatePresence initial={false}>
                  {openIndex === i && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.3, ease: "easeInOut" }}
                      className="overflow-hidden"
                    >
                      <p className="pt-4 text-white/60 text-sm leading-relaxed font-light">
                        {faq.a}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
        </div>
      </div>
    </section>
  );
}

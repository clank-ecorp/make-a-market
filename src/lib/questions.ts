export type Question = {
  id: string;
  prompt: string;
  answer: number;
  unit?: string;
  source?: string;
  format: "compact" | "integer" | "currency" | "year" | "percent" | "decimal";
};

export const QUESTIONS: Question[] = [
  {
    id: "tanzania-pop",
    prompt: "What is the population of Tanzania?",
    answer: 67_438_000,
    unit: "people",
    format: "compact",
    source: "World Bank, 2023",
  },
  {
    id: "great-wall-length",
    prompt: "How long is the Great Wall of China, in kilometers?",
    answer: 21_196,
    unit: "km",
    format: "integer",
  },
  {
    id: "earth-moon-distance",
    prompt: "What is the average distance from Earth to the Moon, in kilometers?",
    answer: 384_400,
    unit: "km",
    format: "integer",
  },
  {
    id: "amazon-river-length",
    prompt: "How long is the Amazon River, in kilometers?",
    answer: 6_400,
    unit: "km",
    format: "integer",
  },
  {
    id: "everest-height",
    prompt: "How tall is Mount Everest, in meters?",
    answer: 8_849,
    unit: "m",
    format: "integer",
  },
  {
    id: "mariana-depth",
    prompt: "How deep is the Mariana Trench at its deepest point, in meters?",
    answer: 10_984,
    unit: "m",
    format: "integer",
  },
  {
    id: "speed-of-light",
    prompt: "What is the speed of light in a vacuum, in km/s?",
    answer: 299_792,
    unit: "km/s",
    format: "integer",
  },
  {
    id: "human-genes",
    prompt: "Approximately how many protein-coding genes are in the human genome?",
    answer: 19_900,
    unit: "genes",
    format: "integer",
  },
  {
    id: "us-population",
    prompt: "What is the population of the United States?",
    answer: 334_900_000,
    unit: "people",
    format: "compact",
    source: "US Census, 2024",
  },
  {
    id: "tokyo-pop",
    prompt: "What is the population of the Tokyo metropolitan area?",
    answer: 37_400_000,
    unit: "people",
    format: "compact",
  },
  {
    id: "burj-khalifa",
    prompt: "How tall is the Burj Khalifa, in meters?",
    answer: 828,
    unit: "m",
    format: "integer",
  },
  {
    id: "eiffel-tower",
    prompt: "How tall is the Eiffel Tower (including antenna), in meters?",
    answer: 330,
    unit: "m",
    format: "integer",
  },
  {
    id: "statue-liberty",
    prompt: "How tall is the Statue of Liberty (heel to torch), in meters?",
    answer: 93,
    unit: "m",
    format: "integer",
  },
  {
    id: "boeing-747-length",
    prompt: "How long is a Boeing 747-400, in meters?",
    answer: 71,
    unit: "m",
    format: "integer",
  },
  {
    id: "blue-whale-weight",
    prompt: "What is the average weight of a blue whale, in kilograms?",
    answer: 150_000,
    unit: "kg",
    format: "integer",
  },
  {
    id: "world-pop",
    prompt: "What is the world population?",
    answer: 8_100_000_000,
    unit: "people",
    format: "compact",
  },
  {
    id: "china-pop",
    prompt: "What is the population of China?",
    answer: 1_410_000_000,
    unit: "people",
    format: "compact",
  },
  {
    id: "india-pop",
    prompt: "What is the population of India?",
    answer: 1_430_000_000,
    unit: "people",
    format: "compact",
  },
  {
    id: "us-states",
    prompt: "How many US states are there?",
    answer: 50,
    unit: "states",
    format: "integer",
  },
  {
    id: "un-members",
    prompt: "How many member states does the United Nations have?",
    answer: 193,
    unit: "members",
    format: "integer",
  },
  {
    id: "olympic-rings",
    prompt: "How many rings are in the Olympic logo?",
    answer: 5,
    unit: "rings",
    format: "integer",
  },
  {
    id: "marathon-distance",
    prompt: "How long is a marathon, in meters?",
    answer: 42_195,
    unit: "m",
    format: "integer",
  },
  {
    id: "human-bones",
    prompt: "How many bones are in the adult human body?",
    answer: 206,
    unit: "bones",
    format: "integer",
  },
  {
    id: "human-heart-bpm",
    prompt: "What is the average resting human heart rate, in beats per minute?",
    answer: 72,
    unit: "bpm",
    format: "integer",
  },
  {
    id: "earth-circumference",
    prompt: "What is the circumference of the Earth at the equator, in kilometers?",
    answer: 40_075,
    unit: "km",
    format: "integer",
  },
  {
    id: "earth-mass",
    prompt: "What is the mass of the Earth, in 10^24 kilograms?",
    answer: 5.972,
    unit: "× 10²⁴ kg",
    format: "decimal",
  },
  {
    id: "sun-mass",
    prompt: "What is the mass of the Sun, in 10^30 kilograms?",
    answer: 1.989,
    unit: "× 10³⁰ kg",
    format: "decimal",
  },
  {
    id: "milky-way-stars",
    prompt: "Approximately how many stars are in the Milky Way (in billions)?",
    answer: 200,
    unit: "billion stars",
    format: "integer",
  },
  {
    id: "shakespeare-plays",
    prompt: "How many plays did William Shakespeare write?",
    answer: 39,
    unit: "plays",
    format: "integer",
  },
  {
    id: "mona-lisa-year",
    prompt: "In what year did Leonardo da Vinci begin painting the Mona Lisa?",
    answer: 1503,
    format: "year",
  },
  {
    id: "moon-landing-year",
    prompt: "In what year did humans first land on the Moon?",
    answer: 1969,
    format: "year",
  },
  {
    id: "internet-year",
    prompt: "In what year did Tim Berners-Lee invent the World Wide Web?",
    answer: 1989,
    format: "year",
  },
  {
    id: "fall-of-rome",
    prompt: "In what year did the Western Roman Empire fall?",
    answer: 476,
    format: "year",
  },
  {
    id: "magna-carta-year",
    prompt: "In what year was the Magna Carta signed?",
    answer: 1215,
    format: "year",
  },
  {
    id: "us-independence",
    prompt: "In what year did the United States declare independence?",
    answer: 1776,
    format: "year",
  },
  {
    id: "first-flight-year",
    prompt: "In what year did the Wright brothers make their first flight?",
    answer: 1903,
    format: "year",
  },
  {
    id: "amazon-founded",
    prompt: "In what year was Amazon founded?",
    answer: 1994,
    format: "year",
  },
  {
    id: "google-founded",
    prompt: "In what year was Google founded?",
    answer: 1998,
    format: "year",
  },
  {
    id: "apple-founded",
    prompt: "In what year was Apple founded?",
    answer: 1976,
    format: "year",
  },
  {
    id: "ford-model-t",
    prompt: "In what year was the Ford Model T introduced?",
    answer: 1908,
    format: "year",
  },
  {
    id: "macdonalds-stores",
    prompt: "How many McDonald's restaurants are there worldwide?",
    answer: 41_822,
    unit: "stores",
    format: "integer",
  },
  {
    id: "starbucks-stores",
    prompt: "How many Starbucks stores are there worldwide?",
    answer: 38_587,
    unit: "stores",
    format: "integer",
  },
  {
    id: "languages-world",
    prompt: "Approximately how many living languages are spoken in the world?",
    answer: 7_164,
    unit: "languages",
    format: "integer",
  },
  {
    id: "wikipedia-articles",
    prompt: "How many English-language Wikipedia articles are there?",
    answer: 6_900_000,
    unit: "articles",
    format: "compact",
  },
  {
    id: "books-printed",
    prompt: "Approximately how many books have been published in human history (in millions)?",
    answer: 158,
    unit: "million books",
    format: "integer",
  },
  {
    id: "elements-periodic",
    prompt: "How many elements are in the periodic table?",
    answer: 118,
    unit: "elements",
    format: "integer",
  },
  {
    id: "chess-squares",
    prompt: "How many squares are on a chessboard?",
    answer: 64,
    unit: "squares",
    format: "integer",
  },
  {
    id: "piano-keys",
    prompt: "How many keys are on a standard piano?",
    answer: 88,
    unit: "keys",
    format: "integer",
  },
  {
    id: "deck-cards",
    prompt: "How many cards are in a standard deck (no jokers)?",
    answer: 52,
    unit: "cards",
    format: "integer",
  },
  {
    id: "rubiks-combos",
    prompt: "How many possible configurations does a 3×3 Rubik's Cube have (in quintillions)?",
    answer: 43,
    unit: "quintillion",
    format: "integer",
  },
  {
    id: "manhattan-area",
    prompt: "What is the area of Manhattan, in square kilometers?",
    answer: 59,
    unit: "km²",
    format: "integer",
  },
  {
    id: "vatican-area",
    prompt: "What is the area of Vatican City, in hectares?",
    answer: 49,
    unit: "ha",
    format: "integer",
  },
  {
    id: "russia-area",
    prompt: "What is the area of Russia, in square kilometers?",
    answer: 17_098_242,
    unit: "km²",
    format: "compact",
  },
  {
    id: "pacific-ocean-area",
    prompt: "What is the area of the Pacific Ocean, in square kilometers?",
    answer: 165_250_000,
    unit: "km²",
    format: "compact",
  },
];

export function pickRandomQuestion(exclude: Set<string> = new Set()): Question {
  const pool = QUESTIONS.filter((q) => !exclude.has(q.id));
  const list = pool.length > 0 ? pool : QUESTIONS;
  return list[Math.floor(Math.random() * list.length)];
}

export function formatAnswer(q: Question, value?: number): string {
  const v = value ?? q.answer;
  if (q.format === "year") return String(Math.round(v));
  if (q.format === "compact") {
    return new Intl.NumberFormat("en-US", {
      notation: "compact",
      maximumFractionDigits: 2,
    }).format(v);
  }
  if (q.format === "currency") {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(v);
  }
  if (q.format === "percent") {
    return `${v.toFixed(1)}%`;
  }
  if (q.format === "decimal") {
    return v.toLocaleString("en-US", { maximumFractionDigits: 3 });
  }
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(v);
}

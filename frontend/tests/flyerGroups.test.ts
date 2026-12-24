import { describe, expect, it } from "vitest";
import { cardItems, flyerKey, rowPlace, schedulePrice, scheduleTitles } from "../src/scripts/lib/flyerGroups";
import { eventCardGridHtml } from "../src/scripts/views/eventCard";
import { formatMoney } from "../src/scripts/lib/format";
import type { DanceEvent } from "../src/scripts/types";
import { event, seriesEvent } from "./factories";

// One card per flyer and day (the owner, 28 Oct 2026): @studiolatindance's Saturday of classes was nine cards in a row
// with the same flyer; now it's one card with the day's schedule. Events of the same post on other days, or of a series
// or several days, keep their own cards.

const base = event();

/** An event announced by post `post` (its main post), with these details. */
function onFlyer(post: string, overrides: Partial<DanceEvent>): DanceEvent {
  return event({ media: [{ ...base.media[0]!, post_id: post, permalink: `https://www.instagram.com/p/${post}/` }], ...overrides });
}

const ids = (items: ReturnType<typeof cardItems>) =>
  items.map((item) => (item.kind === "event" ? item.event.id : item.events.map((e) => e.id)));

describe("which events share a card", () => {
  it("a flyer's events of one day share one card; its events of another day don't", () => {
    const yoga = onFlyer("p1", { id: "yoga-31-oct", date: "2026-10-31", start_time: "09:00" });
    const salsa = onFlyer("p1", { id: "salsa-31-oct", date: "2026-10-31", start_time: "11:00" });
    const sunday = onFlyer("p1", { id: "salsa-1-nov", date: "2026-11-01", start_time: "11:00" });
    expect(ids(cardItems([yoga, salsa, sunday]))).toEqual([["yoga-31-oct", "salsa-31-oct"], "salsa-1-nov"]);
  });

  describe("a post with a flyer per event (the owner, 23 Dec 2026)", () => {
    /** An event with its own slide of post p1. */
    const own = (slide: number, overrides: Partial<DanceEvent>) =>
      event({ media: [{ ...base.media[0]!, post_id: "p1", flyer: `flyers/p1-${slide}.webp` }], date: "2026-11-14", ...overrides });
    const cards = (...events: DanceEvent[]) => ids(cardItems(events));

    it("two events are two cards, each with its flyer", () => {
      // @galeriacafelibro's concerts at its two places, 28 Nov 2026.
      const parque = own(6, { id: "parque", title: "La Charanga New York", event_type: "concert", venue: "Galería Café Libro - Parque 93" });
      const palermo = own(7, { id: "palermo", title: "Orquesta Punto Baré", event_type: "concert", venue: "Galería Café Libro - Palermo" });
      expect(cards(parque, palermo)).toEqual(["parque", "palermo"]);
      const html = eventCardGridHtml([parque, palermo]);
      expect(html).toContain("p1-6.webp");
      expect(html).toContain("p1-7.webp");
      // @callejonsalsa's class and that night's party, at one place, 27 Nov.
      const clase = own(0, { id: "clase", title: "Clase de salsa con Teffa Murcia", event_type: "workshop", venue: "Callejón" });
      const previa = own(3, { id: "previa", title: "Salsa en la NEVERA: Previa Salsa al Parque", event_type: "party", venue: "Callejón" });
      expect(cards(clase, previa)).toEqual(["clase", "previa"]);
    });

    it("the place's or the organizer's name in both titles doesn't make them one", () => {
      const at = { event_type: "concert", organizer: "Galería Café Libro" } as const;
      const one = own(1, { ...at, id: "a", title: "Son Capital - Galería Café Libro", venue: "Galería Café Libro Palermo" });
      const two = own(2, { ...at, id: "b", title: "Punto Baré - Galería Café Libro", venue: "Galería Café Libro Parque 93" });
      expect(cards(one, two)).toEqual(["a", "b"]);
    });

    it("parts of one bigger event share a card: a studio's classes, or a name in every title", () => {
      const morning = own(2, { id: "dancehall", title: "Clase de Dancehall", event_type: "workshop", venue: "Bureo Sede 127" });
      const night = own(3, { id: "salsa", title: "Clase de Salsa", event_type: "workshop", venue: "Bureo Sede 127" });
      const elsewhere = own(4, { id: "norte", title: "Clase de Bachata", event_type: "workshop", venue: "Bureo Sede 109" });
      expect(cards(morning, night, elsewhere)).toEqual([["dancehall", "salsa"], "norte"]);
      const show = (id: string, slide: number, title: string) => own(slide, { id, title, event_type: "show", venue: `Teatro ${id}` });
      const festival = "XIX Festival Danza en la Ciudad";
      expect(cards(show("a", 0, `Ancestros - ${festival}`), show("b", 1, `Sentires - ${festival}`), show("c", 2, "CLAN"))).toEqual([
        ["a", "b"],
        "c",
      ]);
    });

    it("events on one flyer stay together next to one with its own", () => {
      // @studiolatindance, 31 Oct 2026: the Halloween social on its flyer, eight classes on the other.
      const social = own(0, { id: "social", title: "Halloween en Studio Latin Dance", event_type: "social", venue: "Ambas sedes" });
      const first = own(1, { id: "uno", title: "Bachata Básica", event_type: "workshop", venue: "Sede Fontibón" });
      const second = own(1, { id: "dos", title: "Salsa Básica", event_type: "workshop", venue: "Sede Norte" });
      expect(cards(social, first, second)).toEqual(["social", ["uno", "dos"]]);
    });
  });

  it("another post, or another account's, is another card", () => {
    const a = onFlyer("p1", { id: "a", date: "2026-10-31" });
    const b = onFlyer("p2", { id: "b", date: "2026-10-31" });
    const c = onFlyer("p1", { id: "c", date: "2026-10-31", account: "otra" });
    expect(ids(cardItems([a, b, c]))).toEqual(["a", "b", "c"]);
  });

  it("the card goes where its first event is, its events in the order they came, even with another between", () => {
    const first = onFlyer("p1", { id: "first", date: "2026-10-31", start_time: "10:00" });
    const other = onFlyer("p2", { id: "other", date: "2026-10-31", start_time: "11:00" });
    const later = onFlyer("p1", { id: "later", date: "2026-10-31", start_time: "12:00" });
    expect(ids(cardItems([first, other, later]))).toEqual([["first", "later"], "other"]);
  });

  it("a series or an event over several days keeps its own card", () => {
    const series = seriesEvent({ id: "series", media: [{ ...base.media[0]!, post_id: "p1" }] });
    const festival = onFlyer("p1", { id: "festival", date: series.date, end_date: "2026-12-07" });
    const day = onFlyer("p1", { id: "day", date: series.date });
    expect(flyerKey(series)).toBeNull();
    expect(flyerKey(festival)).toBeNull();
    expect(ids(cardItems([series, festival, day]))).toEqual(["series", "festival", "day"]);
  });

  it("two nights of a flyer both listed today (last night's still on after midnight) keep a card each", () => {
    const friday = onFlyer("p1", { id: "vie", date: "2026-12-25", start_time: "21:00", end_time: "03:00" });
    const saturday = onFlyer("p1", { id: "sab", date: "2026-12-26", start_time: "21:00", end_time: "03:00" });
    expect(ids(cardItems([friday, saturday], () => "2026-12-26"))).toEqual(["vie", "sab"]);
  });

  it("goes by the day each is listed under (the calendar's day, a series' session)", () => {
    const a = onFlyer("p1", { id: "a", date: "2026-10-31" });
    const b = onFlyer("p1", { id: "b", date: "2026-10-31" });
    expect(ids(cardItems([a, b], (e) => (e.id === "a" ? "2026-10-31" : "2026-11-01")))).toEqual(["a", "b"]);
  });

  it("the filters' leftovers: only the events handed over are rows", () => {
    const bachata = onFlyer("p1", { id: "bachata", date: "2026-10-31", styles: ["bachata"] });
    expect(ids(cardItems([bachata]))).toEqual(["bachata"]); // a schedule of one is an ordinary card
  });
});

describe("a schedule's heading and rows", () => {
  it("what every title shares before a separator heads the card; the rest is each row's", () => {
    expect(scheduleTitles(["Semana Ryan: Dancehall con Erika Díaz", "Semana Ryan: Sexy Style con Cata Velasco"])).toEqual({
      heading: "Semana Ryan",
      rows: ["Dancehall con Erika Díaz", "Sexy Style con Cata Velasco"],
    });
    expect(scheduleTitles(["Taller - Salsa", "taller – Bachata"])).toEqual({ heading: "Taller", rows: ["Salsa", "Bachata"] });
  });

  it("a time's colon is no separator: \"Clase 10:00 Salsa\" isn't \"Clase 10\" and \"00 Salsa\" (bug-squash, 28 Oct)", () => {
    const titles = ["Clase 10:00 Salsa", "Clase 10:00 Bachata"];
    expect(scheduleTitles(titles)).toEqual({ heading: null, rows: titles });
    expect(scheduleTitles(["Social 8:30: Salsa", "Social 8:30: Bachata"]).heading).toBe("Social 8:30");
  });

  it("titles that share nothing stay whole, with no heading", () => {
    const titles = ["Yoga", "Bachata Básica", "Salsa Básica"];
    expect(scheduleTitles(titles)).toEqual({ heading: null, rows: titles });
    expect(scheduleTitles(["Workshops Pro Fondos", "Workshop Pro Fondos: Sabroseo"]).heading).toBeNull();
  });
});

describe("a row's place, when the rows' places differ", () => {
  it("only the part that tells them apart: the venue, else the area, else the address", () => {
    const sede = (venue: string) =>
      onFlyer("p1", { venue, organizer: "Bureo Dance Studio", address: "Calle 127 #15-20", area: "Usaquén" });
    expect([sede("Sede 109"), sede("Sede 127")].map(rowPlace([sede("Sede 109"), sede("Sede 127")]))).toEqual(["Sede 109", "Sede 127"]);
    const area = (name: string) => onFlyer("p1", { venue: null, address: null, area: name });
    const both = [area("Fontibón"), area("Norte")];
    expect(both.map(rowPlace(both))).toEqual(["Fontibón", "Norte"]);
  });
});

describe("a schedule's price", () => {
  const priced = (...amounts: number[]) =>
    onFlyer("p1", { prices: amounts.map((amount_cop) => ({ label: "Entrada", amount_cop, condition: null })) });

  it("the one they all have, else from the lowest; nothing when the lowest is free or none has one", () => {
    expect(schedulePrice([priced(20000), priced(20000)])).toBe(formatMoney(20000));
    expect(schedulePrice([priced(20000), priced(30000)])).toBe(`Desde ${formatMoney(20000)}`);
    expect(schedulePrice([priced(20000), priced()])).toBe(`Desde ${formatMoney(20000)}`);
    expect(schedulePrice([priced(0), priced(30000)])).toBe("");
    expect(schedulePrice([priced(), priced()])).toBe("");
  });
});

describe("the schedule card", () => {
  const classes = [
    onFlyer("p1", { id: "yoga", title: "Yoga", date: "2026-10-31", start_time: "09:00", event_type: "workshop" }),
    onFlyer("p1", { id: "bachata", title: "Bachata Básica", date: "2026-10-31", start_time: "10:00", event_type: "workshop" }),
  ];
  const html = eventCardGridHtml(classes);

  it("is one card with the flyer once, and a row per event that is that event's card", () => {
    expect(html.match(/<article /g)).toHaveLength(1);
    expect(html.match(/class="event-card__flyer"/g)).toHaveLength(1);
    expect(html).toMatch(/<article class="event-card event-card--schedule" data-flyer-card /);
    expect(html.match(/<li class="schedule__row" data-event-card="(yoga|bachata)"/g)).toHaveLength(2);
    expect(html.match(/class="event-card__hit schedule__title"/g)).toHaveLength(2);
    expect(html.match(/data-save="(yoga|bachata)"/g)).toHaveLength(2);
  });

  it("says the time on each row and the type once, on the flyer, when they share it", () => {
    expect(html).toContain("9:00 a. m.");
    expect(html).toContain("10:00 a. m.");
    expect(html.match(/class="tag-type /g)).toHaveLength(1);
    expect(html).not.toContain("schedule__note");
  });

  it("says each row's type when they differ (a competition, then the social)", () => {
    const night = eventCardGridHtml([
      onFlyer("p2", { id: "jj", title: "Clasificatoria", date: "2026-10-31", start_time: "19:00", event_type: "competition" }),
      onFlyer("p2", { id: "social", title: "Social", date: "2026-10-31", start_time: "20:30", event_type: "social" }),
    ]);
    expect(night).not.toContain('class="tag-type ');
    expect(night.match(/class="schedule__note">(Competencia|Social)</g)).toHaveLength(2);
  });

  it("with no time on any row (a bar's two concerts), no empty time column (bug-squash, 28 Oct)", () => {
    const concert = (id: string) => onFlyer("p4", { id, title: id, date: "2026-10-31", start_time: null, event_type: "concert" });
    const night = eventCardGridHtml([concert("charanga"), concert("son-capital")]);
    expect(night).toContain('class="schedule schedule--untimed"');
    expect(night).not.toContain("schedule__time");
  });

  it("says each row's place when they differ, and the shared one once otherwise", () => {
    const at = (id: string, area: string) =>
      onFlyer("p3", { id, title: id, date: "2026-10-31", start_time: "10:00", area, venue: null, address: null });
    const split = eventCardGridHtml([at("manana", "Fontibón"), at("noche", "Norte")]);
    expect(split.match(/class="schedule__note">(Fontibón|Norte)</g)).toHaveLength(2);
    const same = eventCardGridHtml([at("uno", "Chapinero"), at("dos", "Chapinero")]);
    expect(same).not.toContain("schedule__note");
    expect(same.match(/>Chapinero</g)).toHaveLength(1); // on screen once; each row still says it to screen readers
  });
});

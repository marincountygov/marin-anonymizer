/* Makes the Synthetic values. Nothing here can belong to a real person: last names and streets are made up, emails use
   the example domains, and 555-0100 to 555-0199 are set aside for fiction in every area code.
   The page loads it before app.js as AnonymizerSamples; the tests load it in Node. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.AnonymizerSamples = api;
})(typeof self !== "undefined" ? self : this, () => {
  "use strict";

  const DAY = 86400000;
  const FIRST_NAMES = ("Alex Amara Andre Anika Avery Bao Beatriz Blake Bruno Camila Carmen Casey Chloe Dahlia Dana Dario Devon Elena "
    + "Elias Emery Farah Felix Fiona Gabriel Grace Hana Harper Hugo Imani Ines Isaac Jada Jamie Jonas Jordan Kai Keiko Kiran Lena "
    + "Leo Lucia Malik Maya Mei Milo Morgan Nadia Nico Noor Omar Parker Priya Quinn Rafael Reese Riley Rosa Rowan Sage Samir "
    + "Simone Skyler Sofia Taylor Teresa Theo Uma Victor Wren Yusuf Zara").split(" ");
  // A made-up last name or street joins one part from each list: Testowell, Mockupbury, Demofield.
  const NAME_STARTS = "Demo Examp Fabri Faux Ficti Imagi Inven Makeup Mockup Mythi Phanto Placeho Preten Proxi Sampel Sampler Stando Storyb Testo Trialo".split(" ");
  const NAME_ENDS = "berg bury dale dorf feld field ford ham hurst land lington man mere mont more ridge sby son stone ton well wick wood worth".split(" ");
  const STREET_TYPES = "Avenue Court Drive Lane Place Road Street Way".split(" ");
  const EMAIL_DOMAINS = ["example.com", "example.net", "example.org"];

  const number = (low, high) => low + Math.floor(Math.random() * (high - low + 1));
  const pick = (list) => list[number(0, list.length - 1)];
  const madeUpName = () => pick(NAME_STARTS) + pick(NAME_ENDS);

  function areaCode() {
    const code = number(200, 999);
    return code % 100 === 11 ? areaCode() : code; // 211, 311 and so on are services, not area codes.
  }

  const MAKERS = {
    fake_name: () => `${pick(FIRST_NAMES)} ${madeUpName()}`,
    fake_email: () => `${pick(FIRST_NAMES)}.${madeUpName()}${number(1, 99)}@${pick(EMAIL_DOMAINS)}`.toLowerCase(),
    fake_phone: () => `${areaCode()}-555-01${String(number(0, 99)).padStart(2, "0")}`,
    fake_address: () => `${number(100, 9999)} ${madeUpName()} ${pick(STREET_TYPES)}`,
    fake_date: () => new Date(Date.now() - number(1, 365) * DAY).toISOString().slice(0, 10)
  };

  /** One sample value for an action such as "fake_name". */
  function make(action) {
    if (!Object.hasOwn(MAKERS, action)) throw new Error(`Unknown anonymization action: ${action}`);
    return MAKERS[action]();
  }

  return Object.freeze({ make });
});

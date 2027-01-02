import { applySuggestion, Pipeline } from "@nightingale/core";
import { describe, expect, it } from "vitest";
import { Library } from "../src/index.js";

const lib = new Pipeline({ checkers: [new Library()] });
const fixAll = async (text: string) => {
  const ss = await lib.check(text);
  for (const s of [...ss].reverse()) text = applySuggestion(text, s);
  return text;
};

describe("library rules", () => {
  it("removes repeated words", async () => expect(await fixAll("It was the the best.")).toBe("It was the best."));
  it("allows 'had had'", async () => expect(await lib.check("She had had enough.")).toEqual([]));
  it("fixes a/an", async () => {
    expect(await fixAll("I ate a apple.")).toBe("I ate an apple.");
    expect(await fixAll("It is an car.")).toBe("It is a car.");
    expect(await lib.check("An hour, a university, a one-off, an FBI agent.")).toEqual([]);
  });
  it("capitalizes sentence starts", async () => expect(await fixAll("hi there. how are you?")).toBe("Hi there. How are you?"));
  it("collapses extra spaces", async () => expect(await fixAll("Two  spaces.")).toBe("Two spaces."));
});

describe("new rules", () => {
  it("could of → could have", async () => expect(await fixAll("I could of won.")).toBe("I could have won."));
  it("alot → a lot", async () => expect(await fixAll("Thanks alot.")).toBe("Thanks a lot."));
  it("its a → it's a", async () => expect(await fixAll("Its a good day.")).toBe("It's a good day."));
  it("better then → better than", async () => expect(await fixAll("This is better then that.")).toBe("This is better than that."));
  it("keeps 'and then him'", async () => expect(await lib.check("I saw her and then him.")).toEqual([]));
  it("wordy phrases", async () => {
    expect(await fixAll("We met in order to plan.")).toBe("We met to plan.");
    expect(await fixAll("Due to the fact that it rained, we left.")).toBe("Because it rained, we left.");
  });
  it("punctuation spacing", async () => {
    expect(await fixAll("Hello , world.")).toBe("Hello, world.");
    expect(await fixAll("Red,green and blue.")).toBe("Red, green and blue.");
    expect(await fixAll("It ended.Then we left.")).toBe("It ended. Then we left.");
    expect(await fixAll("Wow!!")).toBe("Wow!");
  });
  it("punctuation: colons, ?/! spacing, double dots, parentheses", async () => {
    expect(await fixAll("Note:the office is closed.")).toBe("Note: the office is closed.");
    expect(await fixAll("Agenda:Budget review.")).toBe("Agenda: Budget review.");
    expect(await fixAll("Really?she left.")).toBe("Really? she left.");
    expect(await fixAll("Wow!this is great.")).toBe("Wow! this is great.");
    expect(await fixAll("Thanks for the gift..")).toBe("Thanks for the gift.");
    expect(await fixAll("Pens, books etc.. are fine.")).toBe("Pens, books etc. are fine.");
    expect(await fixAll("I am late ( traffic ) today.")).toBe("I am late (traffic) today.");
    expect(await fixAll("See the invoice(for March) now.")).toBe("See the invoice (for March) now.");
  });
  it("punctuation: leaves code, URLs, times, ratios and emoticons alone", async () => {
    for (const t of [
      "Visit https://x.org?ref=home today.", "Search label:bug before filing.", "Mix it 3:1 at 10:30.",
      "Call max(left, right) in the loop.", "List the friend(s) here.", "Thanks :) and sorry :-(",
      "He waited... but nobody came.", "Use f(x) = x + 1.",
    ]) expect(await lib.check(t)).toEqual([]);
  });
  it("leaves numbers, times, ellipses and abbreviations alone", async () => {
    expect(await lib.check("It costs 1,000 dollars at 10:30 in the U.S. and e.g. here... Wait.")).toEqual([]);
  });
  it("lowercase i", async () => expect(await fixAll("Then i left and i'm happy.")).toBe("Then I left and I'm happy."));
  it("flags long sentences without a fix", async () => {
    const long = "This sentence keeps going " + Array.from({ length: 34 }, (_, i) => ["and", "then", "more", "words"][i % 4]).join(" ") + " until it ends.";
    const s = (await lib.check(long)).find((x) => x.ruleId === "long-sentence");
    expect(s?.replacements).toEqual([]);
  });
  it("a long-sentence note doesn't hide word fixes inside it", async () => {
    const long = "this sentence has a apple " + Array.from({ length: 34 }, (_, i) => ["and", "then", "more", "words"][i % 4]).join(" ") + ".";
    const ids = (await lib.check(long)).map((x) => x.ruleId);
    expect(ids).toEqual(expect.arrayContaining(["long-sentence", "a-an", "sentence-capital"]));
  });
  it("flags passive voice with an actor", async () => {
    const s = (await lib.check("The letter was written by Sam.")).find((x) => x.ruleId === "passive");
    expect(s?.original).toBe("was written");
  });
});

describe("learner phrases", () => {
  it("drops redundant particles", async () => {
    expect(await fixAll("Please return back the form.")).toBe("Please return the form.");
    expect(await fixAll("Kindly revert back soon.")).toBe("Kindly revert soon.");
    expect(await fixAll("She coped up with it.")).toBe("She coped with it.");
    expect(await fixAll("He emphasised on quality.")).toBe("He emphasised quality.");
    expect(await fixAll("You mentioned about the fee.")).toBe("You mentioned the fee.");
    expect(await fixAll("Can you repeat again?")).toBe("Can you repeat?");
  });
  it("fixes prepositions and plurals", async () => {
    expect(await fixAll("Can you explain me this?")).toBe("Can you explain to me this?");
    expect(await fixAll("She was angry on him.")).toBe("She was angry with him.");
    expect(await fixAll("It is cheap. In the other hand, it is slow.")).toBe("It is cheap. On the other hand, it is slow.");
    expect(await fixAll("One of my friend called.")).toBe("One of my friends called.");
  });
  it("leaves correct look-alikes alone", async () => {
    for (const t of [
      "He finally got his back pay.", "We should return back issues to the shelf.",
      "Please explain US trade policy.", "She was angry on her behalf.", "I was annoyed on Monday.",
      "He mentioned about 20 problems.", "The warning is emphasized on the label.",
      "She held a pen in one hand and a cup in the other hand.", "We tried again and again; it repeated again and again.",
      "One of my friend's cars broke down.", "We had a discussion about it.",
    ]) expect(await lib.check(t), t).toEqual([]);
  });
});

describe("did + past", () => {
  it("uses the base form after do/does/did", async () => {
    expect(await fixAll("I didn't went there.")).toBe("I didn't go there.");
    expect(await fixAll("She did not told me.")).toBe("She did not tell me.");
    expect(await fixAll("Did you saw it?")).toBe("Did you see it?");
    expect(await fixAll("He doesn't knew.")).toBe("He doesn't know.");
  });
  it("leaves correct uses alone", async () => {
    for (const t of [
      "Did you go home?", "They did not find it.", "The company was founded and did not grow.",
      "Whatever she did went well.", "I did, and then I left.", "What they did made sense.",
    ]) expect(await lib.check(t), t).toEqual([]);
  });
});

describe("learner grammar (Arabic, Spanish, Chinese speakers)", () => {
  it("fixes agreement", async () => {
    expect(await fixAll("He always study late.")).toBe("He always studies late.");
    expect(await fixAll("My brother work at a bank.")).toBe("My brother works at a bank.");
    expect(await fixAll("Each of the reports need a signature.")).toBe("Each of the reports needs a signature.");
    expect(await fixAll("The people is waiting.")).toBe("The people are waiting.");
  });
  it("fixes verb forms and tense", async () => {
    expect(await fixAll("She is study hard.")).toBe("She is studying hard.");
    expect(await fixAll("Yesterday I go to the bank.")).toBe("Yesterday I went to the bank.");
    expect(await fixAll("I am agree with you.")).toBe("I agree with you.");
    expect(await fixAll("I have 30 years and I work here.")).toBe("I am 30 years old and I work here.");
  });
  it("fixes prepositions and linking words", async () => {
    expect(await fixAll("The price depend of the hours.")).toBe("The price depends on the hours.");
    expect(await fixAll("We depend of you.")).toBe("We depend on you.");
    expect(await fixAll("The team consist in five people.")).toBe("The team consists of five people.");
    expect(await fixAll("I lived there since three years.")).toBe("I lived there for three years.");
    expect(await fixAll("Although it rained, but we went out.")).toBe("Although it rained, we went out.");
    expect(await fixAll("Because it was late, so we left.")).toBe("Because it was late, we left.");
  });
  it("fixes learner phrases", async () => {
    expect(await fixAll("Please assist to the meeting.")).toBe("Please attend the meeting.");
    expect(await fixAll("She entered in the room.")).toBe("She entered the room.");
    expect(await fixAll("Could you borrow me your pen?")).toBe("Could you lend me your pen?");
    expect(await fixAll("Can you open the light?")).toBe("Can you turn on the light?");
    expect(await fixAll("I very like it.")).toBe("I really like it.");
    expect(await fixAll("The reason is because it rained.")).toBe("The reason is that it rained.");
    expect(await fixAll("The most of the staff left.")).toBe("Most of the staff left.");
    expect(await fixAll("She is married with a doctor.")).toBe("She is married to a doctor.");
    expect(await fixAll("The life is hard.")).toBe("Life is hard.");
    expect(await fixAll("I am student of law.")).toBe("I am a student of law.");
    expect(await fixAll("He is engineer at Siemens.")).toBe("He is an engineer at Siemens.");
  });
  it("leaves correct look-alikes alone", async () => {
    for (const t of [
      "Does he always study late?", "Let her go home.", "I insist that she study harder.", "We made him work late.",
      "Did my brother work here?", "My sister and his brother live in Leeds.", "Her husband work permit expired.",
      "Neither of the options works.", "They are study partners.", "It is work, not play.", "We are live on air now.",
      "Happiness consists in small things.", "I have 30 years of experience.", "I have been here since two years ago.",
      "Since three years had passed, they reopened the case.", "We are agreed on the plan.",
      "Because he was late, so many people left.", "Because of the rain, so what?", "Although tired, she worked, but slowly.",
      "He assisted the nurse.", "The data was entered in the system.", "Open the lights menu in settings.",
      "It is very like him to say that.", "I very much like it.", "Make the most of the day.",
      "She is married with two children.", "The life of a soldier is hard.", "He is student of the month.",
      "Last week my team finished the project.",
    ]) expect(await lib.check(t), t).toEqual([]);
  });
});

import { readability, syllables } from "../src/index.js";
describe("readability", () => {
  it("counts syllables roughly", () => {
    expect(syllables("cat")).toBe(1);
    expect(syllables("water")).toBe(2);
    expect(syllables("beautiful")).toBe(3);
  });
  it("scores simple text as easy and dense text as hard", () => {
    expect(readability("The cat sat on the mat. It was warm. We had fun.")!.score).toBeGreaterThan(80);
    expect(readability("Notwithstanding considerable organizational complexities, interdepartmental collaboration necessitates comprehensive institutional restructuring.")!.score).toBeLessThan(30);
  });
});

describe("technical writing", () => {
  it("leaves the abbreviation i.e. alone", async () => expect(await lib.check("Fast, i.e. under a second.")).toEqual([]));
  it("lose / loose", async () => {
    expect(await fixAll("If you loose the connection, retry.")).toBe("If you lose the connection, retry.");
    expect(await lib.check("The screw is loose. Wear loose clothes.")).toEqual([]);
  });
  it("affect on → effect on", async () => {
    expect(await fixAll("It has no affect on speed.")).toBe("It has no effect on speed.");
    expect(await lib.check("Heat can affect on-call staff.")).toEqual([]);
  });
  it("your going → you're going", async () => {
    expect(await fixAll("I think your going to need it.")).toBe("I think you're going to need it.");
    expect(await lib.check("Your going-away party and your not-for-profit work.")).toEqual([]);
  });
  it("more comparatives before then", async () => {
    expect(await fixAll("It is stricter then before.")).toBe("It is stricter than before.");
  });
  it("was build → was built", async () => {
    expect(await fixAll("The image was build yesterday.")).toBe("The image was built yesterday.");
    expect(await lib.check("The last good one was build 42.")).toEqual([]);
  });
  it("singular software subject + bare verb", async () => {
    expect(await fixAll("The parse() function return a dict.")).toBe("The parse() function returns a dict.");
    expect(await fixAll("The handler crash the server.")).toBe("The handler crashes the server.");
    expect(await lib.check("Does the function return a value? Make the method return null.")).toEqual([]);
    expect(await lib.check("The test function return value is null.")).toEqual([]);
  });
  it("plural subject before a prepositional phrase", async () => {
    expect(await fixAll("The logs from the nightly run shows a timeout.")).toBe("The logs from the nightly run show a timeout.");
    expect(await fixAll("The results of the survey is clear.")).toBe("The results of the survey are clear.");
    expect(await lib.check("The news from the front shows progress. The status of the jobs is fine.")).toEqual([]);
    expect(await lib.check("The users of the app that is popular left.")).toEqual([]);
  });
});

describe("confused words", () => {
  it("your / their / who's / whose / were in contractions", async () => {
    expect(await fixAll("Honestly, your the best.")).toBe("Honestly, you're the best.");
    expect(await fixAll("Their so proud of you.")).toBe("They're so proud of you.");
    expect(await fixAll("Their is a cat outside.")).toBe("There is a cat outside.");
    expect(await fixAll("Who's phone is this?")).toBe("Whose phone is this?");
    expect(await fixAll("I know whose coming.")).toBe("I know who's coming.");
    expect(await fixAll("Were going to be late.")).toBe("We're going to be late.");
    expect(await fixAll("Meet me were the bus stops.")).toBe("Meet me where the bus stops.");
    expect(await lib.check("Your very own copy. Your so-called fix. Their right to vote. Their late father.")).toEqual([]);
    expect(await lib.check("Your welcome email is ready. Who's driving, and whose car is it?")).toEqual([]);
    expect(await lib.check("Were you going to call? Were ready meals available? The man whose running shoes were lost.")).toEqual([]);
  });
  it("too much / too many", async () => {
    expect(await fixAll("Don't spend to much time on it.")).toBe("Don't spend too much time on it.");
    expect(await fixAll("There are way to many tabs.")).toBe("There are way too many tabs.");
    expect(await lib.check("It came to much less than we feared. I spoke to many people. It led to much confusion.")).toEqual([]);
  });
  it("quite / quiet", async () => {
    expect(await fixAll("It was quiet amazing.")).toBe("It was quite amazing.");
    expect(await fixAll("It took quiet a while.")).toBe("It took quite a while.");
    expect(await lib.check("The street was quiet late at night. It is quiet enough. Please quiet the crowd. A quiet small town.")).toEqual([]);
  });
  it("advise / advice", async () => {
    expect(await fixAll("Can anyone advice me on this?")).toBe("Can anyone advise me on this?");
    expect(await fixAll("Thanks for your advise.")).toBe("Thanks for your advice.");
    expect(await lib.check("The lawyers that advise us agree. Some advise caution. Thanks for the advice you gave. Access to advice on tax.")).toEqual([]);
  });
  it("whether / weather", async () => {
    expect(await fixAll("I'm not sure weather we should go.")).toBe("I'm not sure whether we should go.");
    expect(await lib.check("We checked weather forecasts. The weather we had was awful. Talk about weather the whole time.")).toEqual([]);
  });
  it("except / accept, piece / peace, more X then", async () => {
    expect(await fixAll("All files were included accept the two drafts.")).toBe("All files were included except the two drafts.");
    expect(await fixAll("Can I have a peace of cake?")).toBe("Can I have a piece of cake?");
    expect(await fixAll("It was more significant then we thought.")).toBe("It was more significant than we thought.");
    expect(await lib.check("Will everyone accept the two offers? It gives peace of mind. The Peace of Westphalia. We bought more milk then went home.")).toEqual([]);
  });
});

describe("confused words: were after thanks / interjections", () => {
  it("were → we're only where no subject precedes", async () => {
    expect(await fixAll("Thanks for the invite, but were not able to come.")).toBe("Thanks for the invite, but we're not able to come.");
    expect(await fixAll("Sorry, were running late.")).toBe("Sorry, we're running late.");
    expect(await fixAll("Sorry, were going to be late.")).toBe("Sorry, we're going to be late.");
    expect(await lib.check("They came but were not able to stay. Sorry, were you going to call? Thanks to the team, who were not told.")).toEqual([]);
  });
});

describe("verb forms after have, modals and to", () => {
  it("has went → has gone", async () => {
    expect(await fixAll("The payment has went through.")).toBe("The payment has gone through.");
    expect(await fixAll("She had already ate.")).toBe("She had already eaten.");
  });
  it("should came → should come", async () => {
    expect(await fixAll("I should came by noon.")).toBe("I should come by noon.");
    expect(await fixAll("We can't went today.")).toBe("We can't go today.");
    expect(await fixAll("They could saw the pattern.")).toBe("They could see the pattern.");
  });
  it("want to went → want to go", async () => {
    expect(await fixAll("I want to went home.")).toBe("I want to go home.");
    expect(await fixAll("I need to paid the bill.")).toBe("I need to pay the bill.");
  });
  it("must to submit → must submit", async () => expect(await fixAll("You must to submit it.")).toBe("You must submit it."));
  it("leaves nouns, names and adjectives alone", async () => {
    const ok = [
      "The will gave everything to his son.", "With all his might, he threw it.", "The can broke open.",
      "Will gave a talk.", "You can saw the plank in half.", "We could saw through the pipe.", "Her strong will to live surprised them.",
      "The union agreed to paid overtime.", "Move it to sent items.", "She gave it to Saw Lwin.",
      "They have read access.", "She should have gone.", "I have broken glass in the car.",
    ];
    for (const t of ok) expect((await lib.check(t)).filter((s) => s.ruleId === "verb-forms"), t).toEqual([]);
  });
});

describe("learner nouns: comparatives, uncountables, articles", () => {
  const nouns = async (t: string) => (await lib.check(t)).filter((s) => s.ruleId === "learner-nouns");
  it("fixes comparatives", async () => {
    expect(await fixAll("He sings gooder than me.")).toBe("He sings better than me.");
    expect(await fixAll("This is more good than that. It was more bad than before.")).toBe("This is better than that. It was worse than before.");
    expect(await fixAll("It is superior than ours and he is senior than me.")).toBe("It is superior to ours and he is senior to me.");
    expect(await fixAll("She is elder than him.")).toBe("She is older than him.");
    expect(await fixAll("It is not as good than the old one.")).toBe("It is not as good as the old one.");
  });
  it("fixes counted uncountable nouns", async () => {
    expect(await fixAll("Send the feedbacks and homeworks.")).toBe("Send the feedback and homework.");
    expect(await fixAll("We bought machineries, stationeries and jewelleries.")).toBe("We bought machinery, stationery and jewellery.");
    expect(await fixAll("Not enough evidences. We need more staffs.")).toBe("Not enough evidence. We need more staff.");
    expect(await fixAll("I have a good news for you and a homework to do.")).toBe("I have good news for you and homework to do.");
    expect(await fixAll("The traffic were bad. The software have bugs.")).toBe("The traffic was bad. The software has bugs.");
    expect(await fixAll("Much people came.")).toBe("Many people came.");
  });
  it("fixes missing and extra articles", async () => {
    expect(await fixAll("I have question about it. There is problem with the app.")).toBe("I have a question about it. There is a problem with the app.");
    expect(await fixAll("He is best player in the team. She is most reliable employee here.")).toBe("He is the best player in the team. She is the most reliable employee here.");
    expect(await fixAll("She speaks the English well. We need the both reports in a same folder.")).toBe("She speaks English well. We need both reports in the same folder.");
    expect(await fixAll("She was teacher before.")).toBe("She was a teacher before.");
  });
  it("leaves correct look-alikes alone", async () => {
    for (const t of [
      "It does more good than harm.", "He is regarded as better than his rivals.", "She is a do-gooder than most.",
      "She is my elder sister.", "We need more cheap housing.", "Most good teachers agree.",
      "Let me give you a little advice.", "I read a news article and filled in a feedback form.",
      "She has a good knowledge of German and a vocabulary of 5,000 words.", "It was a homework assignment.",
      "If the traffic were lighter, we would walk.", "The staff are in the staffroom.", "Both hospitals cut their staffs.",
      "This evidences a trend.", "Thank you so much people!", "The both of us went.", "They are a same-sex couple.",
      "The English we speak differs from the English language exam.", "He is best friends with Sam.", "He was best man at my wedding.",
      "It is most commonly used in schools.", "It is best left in the fridge.", "She is most helpful in meetings.",
      "I have questions about it.", "We have pen and paper.", "I have problem-solving skills.", "I have no idea.",
      "Is there problem-solving training?", "There is change in the air.", "She is head of research.",
      "He studies the English of Shakespeare.", "We received three pieces of feedback.", "The news is good.",
    ]) expect(await nouns(t), t).toEqual([]);
  });
});

describe("subject–verb agreement", () => {
  const lg = async (t: string) => (await lib.check(t)).filter((s) => s.ruleId === "learner-grammar");
  it("one of + plural noun takes a singular verb", async () => {
    expect(await fixAll("One of my friends live in Toronto.")).toBe("One of my friends lives in Toronto.");
    expect(await fixAll("One of the best features of this phone are its camera.")).toBe("One of the best features of this phone is its camera.");
    expect(await lg("One of the students who are enrolled has withdrawn.")).toEqual([]);
    expect(await lg("One of the boxes that were delivered is damaged.")).toEqual([]);
  });
  it("every/each + singular noun", async () => {
    expect(await fixAll("Every student in the class have to sign.")).toBe("Every student in the class has to sign.");
    expect(await fixAll("Every one of the teachers are invited.")).toBe("Every one of the teachers is invited.");
    expect(await lg("Every day we have a meeting.")).toEqual([]);
    expect(await lg("Neither of the options are perfect.")).toEqual([]);
  });
  it("there is + plural quantity", async () => {
    expect(await fixAll("There is many problems.")).toBe("There are many problems.");
    expect(await fixAll("There was three calls.")).toBe("There were three calls.");
    expect(await lg("There is ten minutes left.")).toEqual([]);
    expect(await lg("There was two-factor login.")).toEqual([]);
    expect(await lg("There is plenty of time.")).toEqual([]);
  });
  it("singular people and things with don't/have", async () => {
    expect(await fixAll("My father don't like it.")).toBe("My father doesn't like it.");
    expect(await fixAll("The app don't load.")).toBe("The app doesn't load.");
    expect(await fixAll("My phone have no storage.")).toBe("My phone has no storage.");
    expect(await fixAll("It have a small problem.")).toBe("It has a small problem.");
    expect(await lg("My parents don't like it. Does my phone have room? Let it have air.")).toEqual([]);
  });
  it("plural subject before a prepositional phrase", async () => {
    expect(await fixAll("The invoices from last quarter is late.")).toBe("The invoices from last quarter are late.");
    expect(await fixAll("The results of both experiments shows a trend.")).toBe("The results of both experiments show a trend.");
  });
  it("singular role nouns and new verbs, but not noun compounds", async () => {
    expect(await fixAll("The manager want the report.")).toBe("The manager wants the report.");
    expect(await fixAll("She always reply late.")).toBe("She always replies late.");
    expect(await lg("The client work was delayed. Did the manager want a copy?")).toEqual([]);
  });
});

describe("prepositions", () => {
  const pr = async (t: string) => (await lib.check(t)).filter((s) => s.ruleId === "prepositions");
  it("adjective and verb + preposition", async () => {
    expect(await fixAll("I am interested for the job.")).toBe("I am interested in the job.");
    expect(await fixAll("He is good in maths.")).toBe("He is good at maths.");
    expect(await fixAll("Kids are afraid from dogs.")).toBe("Kids are afraid of dogs.");
    expect(await fixAll("It depends from the weather.")).toBe("It depends on the weather.");
    expect(await fixAll("We arrived to the airport.")).toBe("We arrived at the airport.");
    expect(await fixAll("We arrived to Lahore.")).toBe("We arrived in Lahore.");
    expect(await fixAll("She is capable to handle it.")).toBe("She is capable of handling it.");
    expect(await fixAll("He is capable to run fast.")).toBe("He is capable of running fast.");
    expect(await fixAll("We are proud on our team.")).toBe("We are proud of our team.");
    expect(await fixAll("Who is responsible of the server?")).toBe("Who is responsible for the server?");
    expect(await fixAll("I listen music daily.")).toBe("I listen to music daily.");
    expect(await fixAll("Sara married with Ahmed.")).toBe("Sara married Ahmed.");
  });
  it("time prepositions", async () => {
    expect(await fixAll("See you in Monday.")).toBe("See you on Monday.");
    expect(await fixAll("I run at the morning.")).toBe("I run in the morning.");
    expect(await fixAll("He wakes up in night.")).toBe("He wakes up at night.");
    expect(await fixAll("It was founded on 2019 by us.")).toBe("It was founded in 2019 by us.");
    expect(await fixAll("Call me on 5 pm today.")).toBe("Call me at 5 pm today.");
    expect(await fixAll("She was born at January.")).toBe("She was born in January.");
    const w = await pr("I work in the weekend.");
    expect(w[0]?.replacements).toEqual(["at the weekend", "on the weekend"]);
  });
  it("leaves correct look-alikes alone", async () => {
    for (const t of [
      "She is good in a crisis and looks good in red.", "I was afraid from the start.", "We arrived to find it locked.",
      "It was very responsible of the company to recall the cars.", "That was responsible of you.", "He was proud on the day.",
      "She was proud on her wedding day.", "It depended from day to day.", "Prices fell in Friday's session.",
      "A dip in Monday trading.", "We met at the morning briefing.", "She teaches in night school.", "Use night mode or work in night mode.",
      "We reported on 2019 and 2020.", "Let's look at January.", "We met at January's meeting.", "The flight leaves at 1900.",
      "Prices at 2019 levels.", "Read the weekend edition, in the weekend edition.", "Anyone interested, for details call me.",
    ]) expect(await pr(t), t).toEqual([]);
  });
});

describe("apostrophes", () => {
  it("adds missing apostrophes to contractions", async () => {
    expect(await fixAll("The figures dont match and I havent checked.")).toBe("The figures don't match and I haven't checked.");
    expect(await fixAll("Im sure Ive sent it.")).toBe("I'm sure I've sent it.");
    expect(await fixAll("We cant approve it and I wont be there.")).toBe("We can't approve it and I won't be there.");
    expect(await fixAll("Lets meet after lunch.")).toBe("Let's meet after lunch.");
  });
  it("keeps the real words wont, cant, lets and Ive", async () => {
    expect(await lib.check("As is his wont, he came early. She was wont to sing.")).toEqual([]);
    expect(await lib.check("Their cant about values fooled nobody. She lets me drive. Jony Ive spoke.")).toEqual([]);
  });
  it("vetoes other checkers' changes to the idiom 'wont'", () => {
    const l = new Library(), t = "As is his wont, he came.", at = t.indexOf("wont");
    expect(l.accepts(t, at, at + 4, "want")).toBe(false);
    expect(l.accepts("I wont go.", 2, 6, "won't")).toBe(true);
  });
  it("fixes its/it's in both directions", async () => {
    expect(await fixAll("Its raining and its already late.")).toBe("It's raining and it's already late.");
    expect(await fixAll("I tried, but its hard to say.")).toBe("I tried, but it's hard to say.");
    expect(await fixAll("The parcel is on it's way.")).toBe("The parcel is on its way.");
    expect(await fixAll("The company changed it's logo.")).toBe("The company changed its logo.");
  });
  it("keeps correct its and it's", async () => {
    expect(await lib.check("The team lost its best player. It's been a long week.")).toEqual([]);
    expect(await lib.check("The government and its never-ending reforms. The crab hid in its shell.")).toEqual([]);
  });
  it("removes apostrophes from plurals after quantifiers", async () => {
    expect(await fixAll("I bought two apple's and three box's.")).toBe("I bought two apples and three boxes.");
    expect(await fixAll("Many student's in our class agree.")).toBe("Many students in our class agree.");
  });
  it("keeps real possessives", async () => {
    expect(await lib.check("Many people's cars were towed. Two weeks' notice is needed. My car's in the garage.")).toEqual([]);
    expect(await lib.check("Some student's bag was left behind. All today's news is good.")).toEqual([]);
  });
  it("you're welcome to", async () => {
    expect(await fixAll("Your welcome to join us.")).toBe("You're welcome to join us.");
    expect(await lib.check("Your welcome to the team was lovely.")).toEqual([]);
  });
});

describe("tense with time phrases", () => {
  it("puts a bare verb into the past when the clause has a past time", async () => {
    expect(await fixAll("We visit the Lahore office last month.")).toBe("We visited the Lahore office last month.");
    expect(await fixAll("Three years ago, she move to Toronto.")).toBe("Three years ago, she moved to Toronto.");
    expect(await fixAll("I write to the bank twelve days ago but nobody has replied.")).toBe("I wrote to the bank twelve days ago but nobody has replied.");
    expect(await fixAll("My cousin ask me for money again yesterday.")).toBe("My cousin asked me for money again yesterday.");
  });
  it("leaves questions, reported speech, comparisons, habits and possessives alone", async () => {
    expect(await lib.check("Did you call him yesterday? I saw them leave two hours ago.")).toEqual([]);
    expect(await lib.check("He says he saw her yesterday. She tells me the parcel came yesterday.")).toEqual([]);
    expect(await lib.check("We pay less than we did a year ago. They take the same bus as last year.")).toEqual([]);
    expect(await lib.check("The files I send every week arrived late last week. Last year's figures show a rise.")).toEqual([]);
  });
  it("replaces the present perfect with the simple past before a finished time", async () => {
    expect(await fixAll("I have seen him yesterday at the mall.")).toBe("I saw him yesterday at the mall.");
    expect(await fixAll("She has joined the company in 2019.")).toBe("She joined the company in 2019.");
    expect(await fixAll("He has gone to Lahore last week.")).toBe("He went to Lahore last week.");
  });
  it("keeps correct perfects", async () => {
    expect(await lib.check("I would have finished it yesterday. Have you seen her since Monday?")).toEqual([]);
    expect(await lib.check("The company has grown from ten staff in 2015 to 200 today.")).toEqual([]);
    expect(await lib.check("I have lived here since 2015. Since then, prices have gone up.")).toEqual([]);
  });
  it("uses the present perfect with since + a starting point", async () => {
    expect(await fixAll("I am living in Karachi since 2015.")).toBe("I have been living in Karachi since 2015.");
    expect(await fixAll("She is working here since March.")).toBe("She has been working here since March.");
    expect(await fixAll("I know him since childhood.")).toBe("I have known him since childhood.");
    expect(await fixAll("My brother works in Dubai since last year.")).toBe("My brother has been working in Dubai since last year.");
  });
  it("leaves 'since' meaning 'because' alone", async () => {
    expect(await lib.check("Since you are here, let's start. Since the server is down, I am working from the backup.")).toEqual([]);
    expect(await lib.check("He is the best captain since 2010.")).toEqual([]);
  });
  it("does not flag 'have you seen'", async () => {
    expect(await lib.check("Have you seen her? I haven't seen it.")).toEqual([]);
  });
});

describe("tense with time phrases: compound nouns", () => {
  it("fixes a noun subject's verb before a plural object, but not a compound noun", async () => {
    expect(await fixAll("Last year the company give bonuses to all staff.")).toBe("Last year the company gave bonuses to all staff.");
    expect(await lib.check("Last week the client visit reports were late.")).toEqual([]);
    expect(await lib.check("Yesterday the sales call ended early.")).toEqual([]);
  });
});

describe("noun-number", () => {
  const nn = async (t: string) => (await lib.check(t)).filter((s) => s.ruleId === "noun-number");
  it("pluralises nouns after numbers and quantifiers", async () => {
    expect(await fixAll("I have two sister who live in Lahore.")).toBe("I have two sisters who live in Lahore.");
    expect(await fixAll("We stayed for several day before we left.")).toBe("We stayed for several days before we left.");
    expect(await fixAll("Only three person came.")).toBe("Only three people came.");
    expect(await fixAll("Both brother of mine work in Dubai.")).toBe("Both brothers of mine work in Dubai.");
  });
  it("singularises nouns after every/each", async () => {
    expect(await fixAll("Every students must bring a pen.")).toBe("Every student must bring a pen.");
    expect(await fixAll("Each employees gets lunch.")).toBe("Each employee gets lunch.");
  });
  it("fixes irregular plurals", async () => {
    expect(await fixAll("The childs were playing.")).toBe("The children were playing.");
    expect(await fixAll("Two mans came in.")).toBe("Two men came in.");
    expect(await fixAll("I hurt both my foots.")).toBe("I hurt both my feet.");
    expect(await fixAll("He lost two tooths and saw twenty sheeps.")).toBe("He lost two teeth and saw twenty sheep.");
  });
  it("leaves compounds, verbs and correct look-alikes alone", async () => {
    for (const t of ["Both brother and sister came.", "All the year round it rains.", "The two year contract ended.",
      "She mans the desk and he foots the bill.", "The peoples of Asia differ.", "Every two weeks we meet.",
      "Our men's team won.", "The Childs family lives here.", "These are my sister's books."])
      expect(await nn(t)).toEqual([]);
  });
  it("keeps 'every one of' for other checkers", async () => {
    const { nounNumber } = await import("../src/rules/noun-number.js");
    const t = "Every one of the students passed.";
    expect(nounNumber.accepts!(t, 0, 9, "Everyone")).toBe(false);
    expect(nounNumber.accepts!("Every one came.", 0, 9, "Everyone")).toBe(true);
  });
});

describe("verb-patterns", () => {
  const vp = async (t: string) => (await lib.check(t)).filter((s) => s.ruleId === "verb-patterns");
  it("builds -ing forms", async () => {
    const { gerund } = await import("../src/rules/verb-patterns.js");
    expect(["swim", "write", "argue", "see", "lie", "play", "begin", "visit"].map(gerund))
      .toEqual(["swimming", "writing", "arguing", "seeing", "lying", "playing", "beginning", "visiting"]);
  });
  it("fixes verb + to where -ing is needed", async () => {
    expect(await fixAll("I enjoy to swim.")).toBe("I enjoy swimming.");
    expect(await fixAll("Would you mind to send it?")).toBe("Would you mind sending it?");
    expect(await fixAll("I am looking forward to meet you.")).toBe("I am looking forward to meeting you.");
    expect(await fixAll("She got used to eat spicy food.")).toBe("She got used to eating spicy food.");
  });
  it("drops 'to' after let/make + person", async () => {
    expect(await fixAll("He made me to stay late.")).toBe("He made me stay late.");
    expect(await fixAll("Please let us to know.")).toBe("Please let us know.");
  });
  it("uses -ing after prepositions", async () => {
    expect(await fixAll("How about go to the beach?")).toBe("How about going to the beach?");
    expect(await fixAll("He left without say goodbye.")).toBe("He left without saying goodbye.");
  });
  it("uses 'to' after decide, agree, hope…", async () => {
    expect(await fixAll("We decided going by train.")).toBe("We decided to go by train.");
    expect(await fixAll("I hope meeting you soon.")).toBe("I hope to meet you soon.");
  });
  it("leaves correct patterns alone", async () => {
    for (const t of ["Bear in mind to bring your ID.", "It is considered to be rude.", "They made it to the airport.",
      "I look forward to your reply.", "He used to drive a bus.", "The knife is used to cut bread.",
      "What about work on the new wing?", "Without sleep, I can't work.", "The offer was suggested to him.",
      "She decided going abroad was a mistake.", "We agreed meeting times with the client.",
      "Everyone is looking forward to lunch.", "The match was postponed to allow repairs."])
      expect(await vp(t), t).toEqual([]);
  });
});

export default {
  title: "Social", icon: "messages-square", lead: "People talking to people, and occasionally to machines.",
  demos: [
    { title: "Chat", html: `<lr-chat title="Ada Lovelace" status="online" messages="day|Yesterday; Ada Lovelace|The engine is assembled.|18:02; Ada Lovelace|It weaves algebraical patterns.|18:02; You|Does it make coffee?|18:10||||read; day|Today; Ada Lovelace|Not yet. Here's the view from the workshop though.|09:38|love!||art:hills; You|Hanging that in my office.|09:41|laugh|Not yet; You|Lunch at noon?|09:41||||read" replies="Noon works. Bring the punch cards.|; Only if we can talk about looms.; I'll be the one counting."></lr-chat>` },
    { title: "Group chat", html: `<lr-chat title="Saturday ride" messages="Priya Raman|Rain until ten, then glorious.|08:12; Priya Raman|Leaving from the bakery.|08:12|like 3; Tom Okafor|The bakery was my idea, for the record.|08:15; You|Nobody disputes your contribution to pastry, @tom|08:16|laugh 2, love|||read; Mei Lin|I'll bring the pump https://cycle.example/routes/ridge|08:20" replies="See you there.; Tyres first, croissants second."></lr-chat>` },
    { title: "Comments", html: `<lr-comments items="Nadia Osei|The third paragraph changed how I hang pictures.|2h|42; > Jonas Weber|Same. My landlord has questions.|1h|18; >> Nadia Osei|Tell him it's load-bearing art.|1h|31; > Mei Lin|Link to the level you used?|40m|3; Tom Okafor|I read this twice and measured once.|20m|9"></lr-comments>` },
    { title: "Post", html: `<lr-post author="Priya Raman" handle="@priya" time="2h" text="Four days, one tent, zero signal. Recommending it to everyone I can now text again. #offgrid" images="art:hills|Ridge at noon; art:sea|The lake; art:flower|Alpine rose; art:orbit|Night sky; art:waves|Morning fog; art:city|Home" likes="1284" shares="37" comments="Tom Okafor|Did the tent survive?|1h|12; Mei Lin|The lake one. Framed. Now.|30m|8"></lr-post>` },
    { title: "Post, words only", html: `<lr-post author="Tom Okafor" handle="@tom" time="5h" text="Every meeting is a podcast if you leave your camera off." likes="8912" shares="640" liked saved></lr-post>` },
    { title: "Profile", html: `<lr-profile name="Katherine Johnson" handle="@kjohnson" bio="Checks the computer's arithmetic. Orbits a speciality. Ask me about #reentry." banner="art:orbit" stats="Posts|312; Followers|48210; Following|96"></lr-profile>` },
    { title: "People", html: `<lr-people title="Who to follow" following="Mei Lin" items="Nadia Osei|Curator, mostly of chairs|online; Mei Lin|Bike mechanic|away; Jonas Weber|Tenant; Priya Raman|Field recordist|busy"></lr-people>` },
    { title: "Notifications", html: `<lr-notifications items="Mei Lin|liked your photo|5m|heart|pink|new; Tom Okafor|replied: “Did the tent survive?”|1h|message-circle|sky|new; Priya Raman|invited you to Saturday ride|3h|calendar|sun; Nadia Osei|started following you|1d|user-plus|mint; Jonas Weber|mentioned you in a complaint to his landlord|3d|at-sign|rust"></lr-notifications>` },
    { title: "Poll", html: `<lr-poll title="Best time for the team walk?" options="Before coffee|4; After coffee|31; Instead of the 3pm meeting|58" closes="in 2 days"></lr-poll>` },
    { title: "Poll, closed", html: `<lr-poll tone="sky" title="Tabs or spaces?" options="Tabs|1023; Spaces|1019; The linter decides|2210" closed></lr-poll>` },
    { title: "Reactions", html: `<lr-reactions items="love 12!; party 4; fire 1"></lr-reactions>` },
    { title: "Voice", html: `<lr-voice tone="sun" fill="solid" script="Remind me to water the ficus before it files a complaint."></lr-voice>` },
    { title: "Call", wide: true, html: `<lr-call title="Weekly sync" elapsed="754" auto people="Nadia Osei|speaking; Tom Okafor|muted; Priya Raman; Mei Lin|hand; Jonas Weber|off muted"></lr-call>` },
    { title: "Inbox", wide: true, html: `<lr-inbox items="Nadia Osei|Chairs for the lobby|I found six that match and one that has opinions.\n\nThe supplier can hold them until Friday. Photos are at https://chairs.example/lobby if you want to judge them before I do.\n\nNadia|9m|new; Railway|Your 14:10 to Lisbon|Platform 4, coach 12, seat 61. The window one.|1h|new star; Tom Okafor|Re: Re: Re: Pastry budget|We are over by eleven croissants.|3h; Jonas Weber|The landlord replied|He used the word “bespoke”. I think we're winning.|1d|star; Mei Lin|Pump, returned|Left it with the front desk. It squeaks now, sorry.|2d"></lr-inbox>` },
    { title: "Prompt", html: `<lr-prompt title="What are we *making?*" models="Swift|Quick answers; Deep|Thinks first, then talks" commands="summarise|Make it shorter; translate|Say it in another language; rewrite|Same idea, better words" suggestions="Plan a weekend in Porto; Explain tides to a cat; Name my sourdough"></lr-prompt>` },
    { title: "Answer", html: `<lr-answer sources="Tides and Water Levels|https://oceanservice.noaa.gov/education/tutorial_tides|The gravitational attraction of the moon causes the oceans to bulge.; The Moon's Orbit|https://science.nasa.gov/moon/orbit|The Moon is moving away from Earth by about an inch a year.">### Tides, for a cat

The **Moon** pulls on the sea, and the sea leans towards it [1]. Twice a day the beach gets *smaller*. This is not your fault.

| Tide | When | Nap spot |
|---|---|---|
| High | 06:12 | Sofa |
| Low | 12:25 | Beach |

1. Water rises, slowly
2. You judge it from a wall
3. It leaves, as it always does [2]

\`\`\`js
const beach = tide === "low" ? "large" : "wet";
\`\`\`</lr-answer>` },
    { title: "Tool calls", html: `<lr-toolcall name="search_flights" status="done" seconds="1.4" open args='{"from":"LIS","to":"OPO","adults":2}' result="6 flights, cheapest €38 at 07:05"></lr-toolcall><lr-toolcall name="check_weather" status="running" args='{"city":"Porto"}'></lr-toolcall><lr-toolcall name="book_hotel" status="ask" args='{"hotel":"Casa do Rio","nights":2}'></lr-toolcall><lr-toolcall name="read_calendar" status="error" seconds="0.3" result="Permission denied. Calendars have boundaries too."></lr-toolcall>` },
    { title: "Agent plan", html: `<lr-agent-plan title="Weekend in Porto" value="2" steps="Find flights|07:05, two seats|4.2s; Check the weather|Umbrella advised|1.1s; Choose a hotel|Comparing three by the river; > Read the reviews; > Ignore the ones in capitals; > Check the breakfast; Book everything; Tell the cat"></lr-agent-plan>` },
    { title: "Nothing yet", wide: true, html: `<lr-grid cols="3"><lr-chat height="360"></lr-chat><lr-notifications></lr-notifications><lr-people></lr-people></lr-grid>` },
  ],
};

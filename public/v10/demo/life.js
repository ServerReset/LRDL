/* Everyday life. Dates are relative, so the demos are always about today. */
export default {
  title: "Life", icon: "sun", lead: "To-dos, habits, focus, sleep, food and the heart in the middle of it.",
  demos: [
    { title: "To-do", html: `<lr-todo title="Today" items="Call mum|tomorrow 6pm|!!; Cancel the gym properly this time|yesterday|!!!; Birthday cake for Ines|fri|!||Flour*,Eggs*,Butter,One candle shaped like a 4; Water the fern; Post the letter|today||done"></lr-todo>` },
    { title: "To-do, empty", html: `<lr-todo title="Groceries" placeholder="Oat milk tomorrow"></lr-todo>` },
    { title: "Pomodoro", html: `<lr-pomodoro></lr-pomodoro>` },
    { title: "Mood", html: `<lr-mood value="82"></lr-mood>` },
    { title: "Notes, a wall of them", wide: true, html: `<lr-note items="Packing
[x] Passport
[x] Charger
[ ] The other charger
[ ] Socks, more than last time|sun; Wifi
The network is called Pretty Fly. The password is on the fridge, under the magnet.|sky; Say this at the meeting
Nothing. Listen first.|pink"></lr-note>` },
    { title: "One note", html: `<lr-note tone="mint" text="Soup
Onion, carrot, celery. Low heat, longer than you think.
Salt at the end."></lr-note>` },
    { title: "Water", html: `<lr-water value="1250"></lr-water>` },
    { title: "Agenda", wide: true, html: `<lr-agenda now="10:42" items="Stand-up|9:00|9:30|sky|Hallway; Write the brief|9:30|10:30|mint|Desk; Design review|11:00|12:00|plum|Room 4; Call with Priya|11:30|12:15|rust|Phone; Lunch, outdoors|13:00|14:00|sun|The bench; Dentist|15:30|16:15|pink|Mill Street"></lr-agenda>` },
    { title: "Habits", wide: true, html: `<lr-habits items="Read ten pages|11011101111101111011111101111111110; Walk before coffee|10010111011110111101110011011101111; No phone in bed|00100110001101110010110100111000111; Practise scales|01101010010111001011001100101100100"></lr-habits>` },
    { title: "Activity rings", html: `<lr-rings items="Move|512|600|kcal; Exercise|46|30|min; Stand|9|12|hours"></lr-rings>` },
    { title: "Workout", html: `<lr-workout items="Bench press|4|8|82.5; Back squat|5|5|110; Curls|3|12|14; Pull-ups|3|6"></lr-workout>` },
    { title: "Sleep", wide: true, html: `<lr-sleep start="23:10" items="awake|8; light|32; deep|48; light|26; rem|18; light|44; deep|36; light|22; awake|5; light|30; rem|34; light|48; deep|12; light|26; rem|42; light|24; awake|7; light|18"></lr-sleep>` },
    { title: "Medication", wide: true, html: `<lr-meds now="12:20" taken="Vitamin D@08:00,Iron@08:00" items="Vitamin D|One, with breakfast|08:00|41|tablet|sun; Iron|Not with tea|08:00|26||rust; Amoxicillin|500 mg|13:00,21:00|6||sky; Cough syrup|Two spoons|21:00||drop|plum"></lr-meds>` },
    { title: "Macros", wide: true, html: `<lr-macros items="Porridge, banana|410|14|72|8; Flat white|120|7|9|6; Chicken wrap|540|38|48|21; Apple|95|0|25|0"></lr-macros>` },
    { title: "Heart rate", html: `<lr-pulse value="128" live></lr-pulse>` },
    { title: "Breathing", html: `<lr-breathe></lr-breathe>` },
    { title: "Goal", wide: true, html: `<lr-goal title="Two weeks in Kyoto" unit="USD" value="3240" target="5000" step="50" since="2026-06-01" by="2027-06-20" history="0,180,420,700,760,1200,1640,1700,2150,2600,2980" milestones="1500|Flights; 3500|Somewhere to sleep"></lr-goal>` },
    { title: "Streak", html: `<lr-streak value="47" best="61" freezes="2" days="111101111111f11111110" label="days of Danish"></lr-streak>` },
  ],
};

import { KITCHEN } from './long';

/** Made-up chats, each with facts that change on the way and questions that depend on them. */
export interface Template {
    name: string;
    about: string;
    questions: string[];
    chat: string;
}

export const TEMPLATES: Template[] = [
    {
        name: 'Home planner',
        about: 'A kitchen over many weeks, with a budget and dates that move',
        questions: ['On what date did the old kitchen come out, and on what date do my parents arrive?', 'What is my budget now, and what did we leave out to keep to it?', 'What did we choose for the worktop, the floor and the tiles?'],
        chat: KITCHEN,
    },
    {
        name: 'Customer support',
        about: 'An order, a new address, and a refund',
        questions: ['Where is my order going, and when does it arrive?', 'How should you contact me?', 'What did I order, and in what size?'],
        chat: `User: Hi, my name is Priya Nair. I ordered a rain jacket last week, order 48213.
Agent: Hello Priya, thanks for getting in touch. I have found order 48213, a rain jacket placed last Tuesday. It has been packed and is waiting for the courier to collect it. Is there something you would like to change before it goes out, or would you like the delivery details?
User: Which size did I pick? I think it was a medium.
Agent: You picked a medium in forest green. Our jackets run a little small, so if you usually wear a jumper underneath, many customers go one size up. I can swap it for a large today at no cost, because the parcel has not left the warehouse yet.
User: Yes, please make it a large. Keep the green.
Agent: Done. Your order is now one rain jacket, large, forest green. The price stays the same at 85 pounds, and you will receive a new confirmation by email in a few minutes. The change does not delay the parcel, which should still leave the warehouse tomorrow morning.
User: Where is it being sent?
Agent: It is addressed to 14 Mill Lane, Leeds, which is the address saved on your account. The courier delivers there on weekdays between eight and six, and asks for a signature. If nobody is in, they leave a card and try once more the next working day.
User: I moved. The new address is 9 Harbour Street, Bristol.
Agent: Thanks for telling me. I have changed the delivery address on this order to 9 Harbour Street, Bristol, and saved it as the main address on your account, so that future orders go there too. The old address in Leeds has been removed. Bristol is served by the same courier and costs nothing extra.
User: When will it arrive now?
Agent: It leaves tomorrow and takes two working days to reach Bristol, so you can expect it on Thursday. You will get a tracking link once the courier scans the parcel, and a one hour delivery window on the morning itself. If Thursday does not suit you, I can ask for a later day.
User: I work on Thursdays. Can it come on Saturday?
Agent: Yes. I have booked Saturday morning, between nine and twelve, at no extra charge. The courier will hold the parcel at the Bristol depot from Thursday, so there is no risk of an earlier attempt. If your plans change, you can move the slot until six on Friday evening.
User: Great. Please don't call me, I never pick up. Email is best.
Agent: Understood. I have set email as the only way we contact you and switched off phone calls and text messages. The courier will be told as well, so the delivery window will reach you by email on Saturday morning. We will use the address you signed in with today.
User: I also bought walking boots last month and they leak.
Agent: I am sorry to hear that. I can see the boots, order 47102, bought five weeks ago for 120 pounds. They are covered by a two year guarantee, and leaking is a fault that it covers. You can choose a replacement pair or a full refund, and in both cases the return is free.
User: A refund, please.
Agent: I have started a full refund of 120 pounds for the boots. A prepaid return label is on its way to your email. Once the parcel is scanned at any drop off point, the money goes back to the card you paid with, usually within three working days. You do not need the original box.
User: Do I have to clean them first?
Agent: A quick wipe is enough. Please make sure they are dry, since wet boots can damage the packaging and hold up the inspection. You do not need to include the laces or insoles if you have replaced them. Just put the return label on the outside and keep the receipt from the drop off point.
User: Do you sell anything waterproof for hiking that lasts longer?
Agent: The Ridge boot is our most durable pair. It has a stitched sole and a membrane that is guaranteed for five years, and it costs 165 pounds. If you mostly walk on paths rather than rough ground, the Trail boot is lighter, costs 130 pounds, and has the same guarantee.
User: I'm vegan, so no leather.
Agent: Then the Trail boot is the one for you. It is made entirely from synthetic materials, including the glue, and is certified by the Vegan Society. The Ridge has a leather upper, so I would avoid it. I have added a note to your account so that we only suggest products without animal materials.
User: I'll think about it. Is there a discount if I buy later?
Agent: You can use the code TRAIL10 for ten percent off the Trail boot until the end of next month. That brings it down to 117 pounds. It works once per customer and can be combined with free delivery, though not with sale prices. I have included the code in your email so you do not lose it.
User: Perfect, thank you.
Agent: You are welcome, Priya. To recap, the jacket arrives on Saturday morning, the boots are being refunded once you send them back, and your discount code is waiting in your inbox. If anything goes wrong with either parcel, just reply to that email and it will come straight to our team.`,
    },
    {
        name: 'Coding assistant',
        about: 'Decisions on a project, some of them reversed',
        questions: ['Which database and which host are we using now?', 'What naming rule do I follow in the code?', 'When do we launch, and what is still left to do?'],
        chat: `User: I'm building a booking app for barbers called Fadebook. It's TypeScript with Next.js.
Assistant: Good choice for this. Next.js lets you keep the booking pages and the API in one project, and TypeScript will help once the schedule rules get complicated. I would start with three things: barbers with their opening hours, services with a length and a price, and bookings that join a customer to a slot. Do you have a database in mind?
User: I was going to use MongoDB.
Assistant: That works. Store each barber as a document with their hours inside it, and keep bookings in their own collection so that they can grow. Put a unique index on the barber and the start time, which stops two people from taking the same slot even when they press the button at the same moment. I can write the schema when you are ready.
User: One rule for the code: I use snake_case for database fields and camelCase everywhere else.
Assistant: Noted. I will name database fields in snake_case, such as start_time and barber_id, and use camelCase for variables, functions and API responses. The simplest way to keep the two apart is one small mapping function per collection, so that the conversion happens in a single place and never leaks into the pages.
User: How should I store times? Some barbers are in Lagos and some in London.
Assistant: Store every time in UTC and keep a time zone name on the barber, such as Africa/Lagos or Europe/London. Work out the open slots in the barber's zone, then convert to UTC when you save. London changes its clocks twice a year and Lagos does not, so never store a fixed offset. A library such as Luxon handles the conversion.
User: Actually, let's switch to Postgres. I want proper transactions.
Assistant: Sensible for bookings. Postgres can also prevent overlaps for you with an exclusion constraint on the barber and the time range, which is stronger than a unique start time because it catches a long appointment running into the next one. I will use Postgres from here on and drop the MongoDB plan. Your snake_case rule fits it naturally.
User: Which ORM?
Assistant: I would use Drizzle. It stays close to SQL, so the exclusion constraint can be written in a migration without fighting the tool, and its types come straight from the schema. Prisma is more popular and has a nicer studio, but it does not support exclusion constraints directly, which means raw migrations for the most important rule in your app.
User: Drizzle it is. I'll host on Vercel.
Assistant: Vercel suits Next.js well. Use a pooled connection string for Postgres, since every function call may open its own connection and a small database runs out quickly. Keep reminders out of the request itself. A scheduled job every five minutes that looks for bookings starting in the next day is enough at your size.
User: Customers should get a reminder by WhatsApp, not email.
Assistant: Then you need the WhatsApp Business API, either from Meta directly or through a provider such as Twilio. Messages you start yourself must use an approved template, and approval takes a day or two, so submit it early. Store a sent_at time on the reminder, and set it in the same transaction, so that a retry can never message somebody twice.
User: How do payments work if somebody doesn't show up?
Assistant: Take a small deposit when they book. With Stripe you can charge it straight away and refund it when they arrive, or save the card and charge only on a missed visit. The first is easier to explain and leads to fewer disputes. Show the rule clearly beside the button, for example that the deposit is kept when they cancel within 24 hours.
User: Deposit of 20 percent, kept if they cancel within 12 hours.
Assistant: Got it, 20 percent, kept for cancellations within 12 hours of the start. I would store the deposit amount and the cancellation deadline on the booking itself, rather than working them out later. If you change the rule next year, old bookings then keep the terms that the customer agreed to. Stripe also needs a webhook to confirm the payment.
User: Vercel is getting expensive, I'm moving to Railway.
Assistant: That is fine, since nothing so far depends on Vercel. On Railway the app runs as a normal server, so you can keep a steady pool of connections and run the reminder job as a second service in the same project. Host Postgres there too and the traffic between them stays private. You will need a Dockerfile or their Next.js preset.
User: What's left before launch? I want to go live on 3 March.
Assistant: Three things. The WhatsApp template must be approved, so submit it this week. The Stripe webhook needs testing with a failed payment as well as a successful one. And the overlap constraint needs a test in which two requests arrive together. With those done, 3 March is realistic. I would invite two barbers a week earlier.
User: The Stripe webhook is done and tested.
Assistant: That leaves the WhatsApp template and the test for two bookings arriving at once. For the test, start two transactions, insert the same slot in both, and check that exactly one succeeds while the other receives a clear message instead of a server error. That message matters, because on a busy Friday it is the one your customers will actually see.`,
    },
    {
        name: 'Personal coach',
        about: 'Health, habits and a goal that moves',
        questions: ['What am I training for, and when is it?', 'Suggest a dinner that suits me.', 'Which days can I train, and is there anything to be careful about?'],
        chat: `User: I'm Tomas. I want to run a 10K in May, but I haven't run in years.
Coach: Welcome, Tomas. May gives us enough time to do this gently. We will begin with three short sessions a week that mix walking and running, and add no more than ten percent each week. The first month should feel almost too easy, because your lungs adapt faster than your tendons do. Do you have any injuries that I should know about?
User: I had surgery on my left knee two years ago. It's fine, but downhill hurts.
Coach: Thank you for telling me. We will stay on flat routes and leave out downhill running altogether for now. I will also add two strength exercises for the muscles around the knee, step ups and slow squats, twice a week. If you ever feel a sharp pain, or the knee swells, stop and see your physiotherapist before the next session.
User: I can train on Mondays, Wednesdays and Saturdays.
Coach: That is a good spread, with a day of rest after each session and two before Monday. Monday and Wednesday will be short, about thirty minutes including the warm up. Saturday will be the longer one, and it will slowly grow into your 10K. Keep the strength exercises for the end of the two short days, while you are still warm.
User: What should I eat before a run?
Coach: Something small and easy to digest about an hour before, such as a banana or a slice of toast. Avoid anything with a lot of fat or fibre, which sits in the stomach. For runs under an hour you do not need to eat on the way. Afterwards, have a normal meal with some protein within two hours. Is there anything that you do not eat?
User: I'm allergic to nuts and I don't eat fish.
Coach: Understood, no nuts and no fish. I will keep both out of every suggestion, including peanut butter and most energy bars, which often contain nuts. Good sources of protein for you are eggs, chicken, beans, lentils, yoghurt and tofu. Do check the label on shop bought granola too, since many brands are made in the same place as nut products.
User: I ran for the first time today. 2 kilometres, with walking breaks.
Coach: Well done, that is the hardest one of all. Two kilometres with breaks is exactly where you should be. Write down how the knee felt tonight and again tomorrow morning, because soreness on the next day tells us more than pain during the run. On Wednesday, do the same distance again, and keep a pace at which you could still talk.
User: My knee was fine. I sleep badly though, about five hours.
Coach: Good news about the knee. Five hours is not much, and sleep is when your body does its repairs, so it matters as much as the running. Try to go to bed at the same time every night, keep your phone out of the bedroom, and have no coffee after two in the afternoon. We will hold the distance steady until your sleep improves.
User: I drink four coffees a day.
Coach: That may well be the cause. Do not stop all at once, or you will get headaches. Go down to three this week, then two the week after, with the last one before noon. Replace the afternoon cup with water or a caffeine free tea. Keep a note of your hours of sleep, and we will look at whether they follow the coffee.
User: Work changed my shifts. I can't do Wednesdays any more, but Thursdays work.
Coach: No problem. Your week is now Monday, Thursday and Saturday. Since Thursday is closer to Saturday, I will make it the easiest session, only twenty five minutes with a very light pace, and move the strength exercises to Monday alone for now. That leaves the legs fresh for the longer run. Tell me if your shifts change again.
User: I'm down to two coffees and I sleep seven hours now!
Coach: That is a big change in a short time, congratulations. Two more hours a night will show in your running within a week or two. We can start to build again, so on Saturday try three and a half kilometres with one short walking break in the middle. Keep the two coffees before noon, as this is clearly working for you.
User: My friends signed up for a half marathon in October. I want to do that instead of the 10K.
Coach: That is a great goal, and October gives us the time to do it properly. The 10K distance is still on the way there, so your training until May barely changes, but it is no longer the target. From June we will add about a kilometre to the Saturday run each week. The flat route rule stays, so please check the profile of the course.
User: The course has one long hill in the middle.
Coach: Then we will prepare for it. Going up is safe for your knee and builds strength, so we can add gentle climbs from July. Coming down is the part to be careful with. Plan to walk that section on the day, which costs you two or three minutes at most, and ask your physiotherapist in the summer whether short, slow descents are a good idea.
User: Good idea. I booked the physio for 12 June.
Coach: Perfect timing, just as the longer runs begin. Ask three things: whether slow descents are safe, whether a knee support would help on the long hill, and whether the strength exercises should change. Bring your notes on soreness as well. After that visit, we will write the plan from July to October together, with a lighter week every fourth week.`,
    },
    {
        name: 'Call assistant',
        about: 'A clinic answering the phone',
        questions: ['When is my appointment, and with whom?', 'Is there anything the dentist must know before treating me?', 'Which number should you ring?'],
        chat: `Caller: Hello, this is Daniel Okoro. I need to see a dentist, I have a toothache.
Agent: Good morning Daniel, you are through to Elm Road Dental. I am sorry to hear about the pain. I can look for an appointment with you now. Before I do, could you tell me where the pain is, how long you have had it, and whether you have any swelling in your face or a fever?
Caller: Bottom right, since Sunday. No swelling, no fever.
Agent: Thank you, that helps. It does not sound like an emergency, but you should be seen this week. If your face swells, or you find it hard to swallow or breathe, please go straight to hospital and do not wait for us. Are you already registered with the clinic, or would this be your first visit?
Caller: First visit. My sister Grace comes to you.
Agent: Lovely, welcome to the clinic. For a first visit we book forty minutes, so that the dentist can take an X-ray and talk through the options before treating anything. The visit costs 65 pounds including the X-ray, and any treatment is quoted separately before it starts. Which days suit you best this week?
Caller: Wednesday morning would be good.
Agent: I have Wednesday at 10:20 with Dr Patel. She sees most of our new patients and has a lot of experience with nervous ones, if that is a worry. We are on the first floor and there is a lift. Shall I put your name on that slot while we go through the rest of your details?
Caller: Yes please. You should know I'm allergic to penicillin.
Agent: That is important, thank you. I have marked a penicillin allergy at the top of your record, where the dentist sees it before anything is prescribed. Please mention it again on the day as well, since we always check twice. Do you take any regular medicine, or have any condition that we should know about?
Caller: I take blood pressure tablets, amlodipine. Nothing else.
Agent: Noted, amlodipine for blood pressure. Keep taking it as normal on the day of the visit, and bring the box with you if you can, so that we can copy the exact dose. Please also eat something light beforehand, because people who come in hungry sometimes feel faint after an injection.
Caller: Oh wait, I forgot, I have a work meeting on Wednesday. Can we move it?
Agent: Of course. On Thursday I have 8:40 with Dr Lindqvist or 16:10 with Dr Patel, and on Friday there is 11:00 with Dr Patel. If the pain is keeping you awake, I would take the earliest one. Moving it now costs nothing, and we only charge for changes made less than a day ahead.
Caller: Thursday 8:40 then.
Agent: Done. You are booked for Thursday at 8:40 with Dr Lindqvist, and the Wednesday slot has been released. Please arrive ten minutes early to fill in a short form. There is street parking outside, which is free until nine, and the number 12 bus stops across the road from the front door.
Caller: What number do you have for me?
Agent: I can see the number you are calling from, which ends in 418. We would use it for a reminder the day before, and to reach you if the dentist is running late. Is that the best one, or would you like me to save a different number for you instead?
Caller: That's my office. Use my mobile, 07700 900 162.
Agent: I have replaced it with your mobile, 07700 900 162, and removed the office number from your record. You will get a text message the day before, and you can reply to it to confirm. If we need to speak to you urgently, that is the number we will ring first.
Caller: Texts are fine, but only ring me after five. I can't pick up at work.
Agent: Understood. I have written down that we may text at any time but should only ring after five. Our desk is open until half past six, so that works well for us. If something urgent comes up earlier in the day, we will send you a text and ask you to ring us back.
Caller: What can I take for the pain until then?
Agent: I cannot give medical advice over the phone, but a pharmacist can, and they will not charge you for it. Tell them about the blood pressure tablets, because some common painkillers do not mix well with them. Many people also find that sleeping with an extra pillow and avoiding very cold drinks helps a little.
Caller: Good idea. Can I pay by card?
Agent: Yes, we take cards, phones and cash, and you pay at the desk after the visit. If treatment turns out to be needed, you can spread anything above 200 pounds over six months without interest. The dentist will give you a written quote first, and nothing goes ahead until you have agreed to it.
Caller: Great, that's everything. Thanks.
Agent: You are welcome, Daniel. We will see you on Thursday morning, and a text will reach your mobile the day before. If the pain gets much worse before then, ring us as soon as we open at eight, because we keep two short slots free every day for people who cannot wait. Take care.`,
    },
    {
        name: 'Sales assistant',
        about: 'A deal where the budget and the buyer change',
        questions: ['What is our budget, and how many seats do we need?', 'Who signs the contract, and by when?', 'What would stop us from buying?'],
        chat: `Customer: Hi, I'm Lena Fischer from Nordwind Logistics. We're looking for software to plan our delivery routes.
Agent: Hello Lena, good to meet you. Route planning is what we do all day, so you are in the right place. To point you at the right plan, it helps to know how many drivers you have, how routes are planned today, and what made you start looking now rather than last year or next year.
Customer: 40 drivers. We do it in spreadsheets, and it takes two people all morning.
Agent: That is a very common starting point. For a fleet of forty, customers usually get the planning down to about twenty minutes, because the software groups the stops and one person only checks the result. Your two planners would then have most of the morning back. Which tools does the plan have to feed into once it is ready?
Customer: We use SAP for orders. It has to connect to that, otherwise it's a no.
Agent: Understood, so the SAP connection is a must. We have a ready made connector that reads orders every five minutes and writes delivery times back. It is included in the Business plan and not in the Starter plan, so I will leave Starter out of the conversation. Setting it up normally takes your IT team about two days.
Customer: What does Business cost?
Agent: It is 29 euros per driver each month, paid yearly, or 35 if you pay monthly. For forty drivers that comes to 1,160 euros a month on the yearly plan. Planners and managers do not count as drivers, so they are free. Does that sit within the range you had in mind for this project?
Customer: Our budget is 1,000 a month.
Agent: Thanks for being open about it. There are two ways to get there. One is a two year agreement, which lowers the price to 25 euros per driver, so exactly 1,000 euros for forty. The other is to start with thirty four drivers and add the rest later. Which of those would be easier to defend inside the company?
Customer: Two years is hard to sell here. We were burned by a long contract before.
Agent: That makes sense, and I would rather not repeat that experience for you. We can write in a way out after twelve months, with ninety days of notice and no fee. You would keep the lower price for as long as you stay. I will mark a long contract without an exit as something that would end the conversation.
Customer: OK, that could work. My boss Henrik signs off on it.
Agent: Good to know. For Henrik, I can prepare a single page with the cost, the hours saved and the exit clause, since that is usually what a decision maker asks about first. Would you like to walk him through it yourself, or should I join a short call and answer the questions about SAP and data protection directly?
Customer: Actually update: we're taking over a small firm in March, so it will be 55 drivers, not 40.
Agent: Congratulations, that is a big step. For fifty five drivers at 25 euros, the total is 1,375 euros a month. You can start with forty now and add the other fifteen in March at the same price, so that you do not pay for people who are not there yet. Does the budget grow with the takeover?
Customer: Yes, we now have 1,500 a month.
Agent: Then the full fleet fits, with 125 euros a month to spare. I would keep that aside for the text messages that tell customers when the driver is near, which cost about two cents each. Most fleets of your size spend less than a hundred euros a month on them, and see far fewer missed deliveries.
Customer: Where is the data stored? It has to be in the EU.
Agent: All of it stays in Frankfurt, including the backups. We sign a data processing agreement as part of the contract, and you can have the list of the companies we rely on before you decide. Drivers can see only their own routes, and their location is recorded only while a route is running, which works councils usually ask about.
Customer: Good. Henrik is leaving though. The new operations head is Marta Kowalski, she'll sign.
Agent: Thank you for telling me. I will address everything to Marta Kowalski and rewrite the first page for someone who has not followed the conversation so far. If she is new to the role, a short call may help more than a document. Would the week after next suit her, or does she need more time to settle in?
Customer: She wants it signed before the end of February, so it's ready for the takeover.
Agent: That is realistic. Counting back, a trial with five drivers would run for the first two weeks of February, IT would connect SAP in the third week, and Marta could sign in the last one. The new drivers would then be added in the first week of March, with an hour of training for each depot.
Customer: Let's do the trial. Use the Hamburg depot.
Agent: Hamburg it is. I will set up five drivers there from the first Monday in February, using a copy of your orders so that nothing in SAP can be changed by accident. After two weeks, we compare the kilometres and the planning time with your spreadsheets. You will get a short report that you can hand to Marta.`,
    },
    {
        name: 'Travel planner',
        about: 'A family trip that moves and shrinks',
        questions: ['Where are we going, and on which dates?', 'What do you need to know when you book food for us?', 'What is our budget, and what is already booked?'],
        chat: `User: I want to plan a trip to Portugal in July. Two adults and our daughter Maya, who is 6.
Agent: That sounds lovely. Portugal is easy with a six year old, since distances are short and restaurants welcome children. July is warm and busy, so beds near the coast go early. Do you see this as one base with day trips, or would you rather move between two or three places? And roughly how many nights do you have?
User: Ten nights. Lisbon and then the beach.
Agent: A good mix. I would suggest four nights in Lisbon and six by the sea, so that you only pack once. The Algarve has the warmest water and gentle beaches, while the coast north of Lisbon is cooler and has bigger waves, which suits surfers more than small children. Which of those sounds more like your family?
User: The Algarve. Our budget is 3,000 euros without flights.
Agent: That works, with a little care. In July, a family room in Lisbon costs about 150 euros a night and an apartment in the Algarve about 170, which comes to roughly 1,600 for ten nights. That leaves around 140 euros a day for food, trains and tickets. I will keep the rooms under those prices as I search.
User: Important: Maya has a nut allergy. A serious one.
Agent: Thank you for telling me early. I will only suggest places that answer clearly about nuts, and avoid bakeries where almond pastries are made beside everything else, which is common in the Algarve. I can also write a small card in Portuguese that explains the allergy, so that you can show it to a waiter wherever you eat.
User: Yes please, that card is a great idea.
Agent: I will add it to your plan, with one version for restaurants and one for shops. Please also carry her medicine in your hand luggage together with a note from the doctor, because airport staff may ask about it. The emergency number in Portugal is 112, and the people who answer it speak English.
User: My wife gets carsick, so we'd rather take trains.
Agent: Then we will leave the car out completely. A direct train runs from Lisbon to the Algarve in about three hours, and seats together cost around 60 euros for the three of you when booked early. I will look for an apartment within walking distance of a station and a beach, so that you do not need taxis every day.
User: Bad news, I can't get July off. It has to be the last week of August.
Agent: No problem. That leaves seven nights rather than ten, from Saturday 22 August to Saturday 29 August. I would split them into two nights in Lisbon and five by the sea, because the city is very hot at the end of August. The sea is at its warmest then, which Maya will enjoy.
User: Seven nights is fine. Skip Lisbon completely, it'll be too hot for her.
Agent: Agreed, seven nights in the Algarve and no city stay. You can fly straight to Faro, which saves the long train ride on the first day. For a week in one place I like Tavira. It is quiet and pretty, it has a station, and a small ferry takes you to an island beach with shallow water.
User: Tavira sounds perfect. Can you find an apartment with a kitchen?
Agent: I found three. The best for you has two bedrooms, a kitchen, a shaded terrace, and is six minutes on foot from the ferry. It costs 165 euros a night, so 1,155 for the week, and can be cancelled for free until 1 August. A kitchen also makes the allergy much easier to handle on tired evenings.
User: Book that one.
Agent: It is booked from 22 to 29 August, under your name, for two adults and one child. You pay on arrival. With the shorter trip, your total comes to about 2,000 euros including food and outings, so you are well under the budget. I have put the free cancellation date in the plan so that you do not miss it.
User: We should lower the budget to 2,200 then. We want to save for the winter.
Agent: Done, the budget is now 2,200 euros without flights. After the apartment, 1,045 is left for seven days, which is close to 150 a day. That covers one meal out each day, the ferry, and two bigger outings. I would pick the boat trip through the lagoon and the small water park, which both suit her age.
User: Maya is scared of boats though. The short ferry is ok.
Agent: Then we skip the lagoon tour and keep the ferry, which takes only five minutes. Instead, you could visit the salt pans on foot to look for flamingos, which are often there in late August, and take the train to Olhão for its market one morning. Both are cheap and easy to leave early when she gets tired.
User: Flamingos! She'll love that. Can you do the restaurant list?
Agent: I will write to six restaurants near the apartment and ask each how they handle nuts in the kitchen. Only the ones that give a clear answer will go on your list, together with the hours and a dish that children tend to like. You will have it a week before you leave, along with the two allergy cards.`,
    },
    {
        name: 'Language tutor',
        about: 'A learner whose goal and weak spots shift',
        questions: ['Why am I learning, and what is my deadline?', 'Which mistakes do I keep making?', 'What should my next lesson look like?'],
        chat: `Student: Hi! I'm Yuki. I want to learn Spanish for a holiday in Mexico.
Tutor: Welcome, Yuki. A holiday is a great reason, because we can start with things you will really say: ordering food, asking the way, and small talk with people you meet. Mexican Spanish is clear and friendly to learners. How much Spanish do you know already, and how much time can you give it on a normal day?
Student: Almost none. I can do 30 minutes in the evening.
Tutor: Half an hour every evening is plenty if we use it well. We will spend ten minutes on listening, ten on speaking and ten on repeating older words. I will keep new words to about eight a day, since more than that tends to be forgotten within a week. Shall we begin with how to introduce yourself?
Student: Yes. "Yo soy Yuki. Yo soy de Japón. Yo soy treinta años."
Tutor: A very good first try. The first two are correct, although Spanish speakers usually drop the "yo". Age works differently: you have years in Spanish, so it is "tengo treinta años". This is one of the most common mistakes for beginners, so I will bring it back a few times until it feels natural to you.
Student: Tengo treinta años. Got it. I hate grammar tables by the way.
Tutor: Then there will be no tables. You will meet each pattern in short sentences and notice the rule yourself, and I will only explain it when you ask or when you get stuck. It takes a little longer at first, but people who learn like this tend to speak sooner. How do you feel about learning through songs or short stories?
Student: I love stories. Songs, not so much.
Tutor: Stories it is. I will write a small one that continues each evening, about a woman called Carmen who opens a café in Oaxaca. Each part uses the words from the day before and adds a few new ones. At the end you retell it in your own words, which is the best speaking practice there is.
Student: "Carmen es en el café." Is that right?
Tutor: Nearly. Use "está" for where someone is, so "Carmen está en el café". Keep "es" for what someone is, as in "Carmen es cocinera". Many learners mix these two up for months, so do not worry about it. I will put both into tomorrow's part of the story, so that you see them side by side.
Student: Ugh, ser and estar. I also mixed them up in the last exercise.
Tutor: I noticed, and that is useful to know. I have written it down as the first thing to work on. For the next week, every story will have three places where you choose between them, and we will look only at the ones you miss. Your listening is already ahead of your speaking, so we have the time for it.
Student: Change of plans! I got a job in Madrid. I start on 1 September.
Tutor: Congratulations, that is wonderful news. It changes a few things. We will move from holiday phrases to work and daily life, such as meetings, renting a flat and opening a bank account. I will also switch to the Spanish spoken in Spain, where friends are addressed as "vosotros" and some everyday words are different from the Mexican ones.
Student: What words are different?
Tutor: A few you will need at once: a mobile is "móvil" rather than "celular", a computer is "ordenador" rather than "computadora", and a flat is "piso" rather than "departamento". People will understand both, so you have not wasted anything. Carmen is moving too: from tomorrow, her café will be in Madrid, so that the story teaches the new words.
Student: Haha poor Carmen. I can do an hour now, but in the morning, before 8.
Tutor: Perfect, mornings are better for memory anyway. An hour lets us add a real conversation of fifteen minutes each day. I will play a colleague, a landlord or a neighbour, and only correct you afterwards, so that you get used to keeping going. We will begin at seven, which leaves you a little time before the day starts.
Student: "Mi trabajo es en Madrid y yo soy muy nerviosa."
Tutor: Good sentence, and two small things. A feeling that passes takes "estar", so "estoy muy nerviosa". For the job, "mi trabajo está en Madrid" is the usual choice, because you are saying where it is. So it is the same pair as before. You are getting them right about half of the time now, up from a third last week.
Student: Progress! What does my company expect? They said B1.
Tutor: B1 means that you can handle most everyday situations and explain your opinion simply. With an hour each day until September, it is within reach, though the speaking part needs the most work. I suggest a practice test at the end of each month, so that we can see early which part is behind and spend more time on it.
Student: Let's do that. Also I can't roll my R at all.
Tutor: Very few learners can at first, and people will understand you without it. Say "pero" quickly several times, then let the tongue relax and push more air for "perro". Two minutes a day is better than twenty at once. I will place a few such words at the start of each lesson, while your mouth is still fresh.
Student: Ok. Tomorrow at 7 then!
Tutor: See you at seven. We will open with two minutes of rolling the R, continue with Carmen meeting her new landlord, and finish with a conversation in which you ask about the rent and the deposit. Please read yesterday's part once more tonight if you have five minutes, and look out for every "está" along the way.`,
    },
    {
        name: 'Recruiter',
        about: 'A candidate whose terms change during hiring',
        questions: ['What salary am I asking for, and when can I start?', 'Which role am I interviewing for now, and what is the next step?', 'Do I need anything special from an employer?'],
        chat: `Candidate: Hello, I'm Amara Diallo. I saw your ad for a data analyst.
Recruiter: Hello Amara, thank you for writing. The data analyst role is with a health company of about two hundred people, in a team of six. It is mostly SQL and dashboards, with some work directly with doctors. Could you tell me a little about what you do now, and what would make you leave it for something new?
Candidate: I've been an analyst at a bank for four years. I want work that matters more to me.
Recruiter: That comes up often with people from banking, and this team would understand it well. Two of them made the same move. Four years is right in the range they asked for. Which tools do you use most days, and is there a project that you are proud of and could talk about without breaking any confidentiality?
Candidate: SQL, Python and Tableau. I built a model that spots fraud, it cut losses by 18%.
Recruiter: That is a strong example, especially with a number attached to it. I will lead with it when I present you. The team uses Looker rather than Tableau, but they have said that they do not mind teaching it. May I ask what you are hoping to earn, so that I do not waste your time with something too low?
Candidate: I'm on 48,000 and looking for 55,000.
Recruiter: Thank you, 55,000 is inside their range, which ends at 58,000. I would name the figure early, because this company prefers to be open about it. They also add five extra days of holiday after the first year. What is your notice period, and are there any dates in the next month when you could not do an interview?
Candidate: Three months notice. And I'm away from the 10th to the 17th.
Recruiter: Noted. Three months is normal for a bank, and they are used to waiting for the right person. I will keep the 10th to the 17th free of interviews. If they move quickly, the first call could be before you leave and the longer interview after you are back. Would you want to work from home for part of the week?
Candidate: Yes. I need to be home by 4 on Tuesdays and Thursdays, I look after my father.
Recruiter: Thank you for telling me, that is good to settle early. The team works from home three days a week and has flexible hours, so it should be easy to arrange. I will mention that you need to finish by four on Tuesdays and Thursdays, without giving the reason unless you want me to. Is that all right?
Candidate: Yes, please don't give the reason.
Recruiter: Of course, the reason stays between us. I have sent your profile with the fraud project first, your salary of 55,000 and the two early finishes. The hiring manager is called Tom Brandt, and he normally answers within two days. If anything changes on your side before then, such as another offer, let me know straight away.
Candidate: Something did change. My bank will let me go after one month.
Recruiter: That is a real advantage, since the team is short of people at the moment. I have changed your notice period to one month and told Tom. He has already read your profile and liked the fraud project. He also asked whether you have ever led other people, because a second position has opened up that is not in the advert.
Candidate: I led two juniors for a year. What's the position?
Recruiter: It is a lead analyst. You would guide three analysts, decide what is measured, and present the results to the board four times a year. Around half of the time is still hands on work. The range goes from 62,000 to 70,000. Tom thinks that you could fit either one, so it depends on what you want to do next.
Candidate: The lead role sounds better. I'd want 66,000 for that.
Recruiter: A sensible figure for that range, and I will back it up with your results and the year of leading two people. I have withdrawn you from the analyst position, so that nobody is confused, and put you forward for lead analyst at 66,000. The early finishes on Tuesdays and Thursdays stay in the notes, as they apply to both.
Candidate: What's the interview like?
Recruiter: There are two rounds. The first is a video call of forty five minutes with Tom, about your work and how you support junior colleagues. The second is on site, where you spend an hour on a small data problem with the team and then explain it to someone who is not technical. No homework is given, and nobody is trying to trick you.
Candidate: Can the first one be on the 20th?
Recruiter: Yes, the 20th is after your trip, and Tom is free at 11:00. I have booked it and sent the link to your email. Please have two stories ready: one where a junior made a mistake and you helped to fix it, and one where your numbers changed somebody's mind. Those are the two things that he asks everyone about.
Candidate: Great. I'm a bit nervous about the board part.
Recruiter: That is understandable, and it is something you can learn on the job. The current lead stays for another two months and would present with you the first time. If Tom asks, say so honestly and mention that you explained the fraud model to people who were not technical. That is the same skill, only with a different audience. Good luck on the 20th.`,
    },
];

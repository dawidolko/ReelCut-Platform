/* Where every recording of the sample project comes from, on what terms, and what was changed in it. */
import type { Locale } from '../lib/project.ts';

type Source = { files: string; picture?: string; terms?: string; title: string; author: string; url: string; origin?: string; licence: string; changes: Record<Locale, string>; shows: Record<Locale, string> };

const COMMONS = 'https://commons.wikimedia.org/wiki/File:';
const WEBB = 'NASA_Interview_Opportunity-_Celebrate_the_James_Webb_Space_Telescope%E2%80%99s_First_Year_Of_Amazing_Science_With_a_New_Observation_Live_Shots_(SVS14349_-_';
const SVS = 'https://svs.gsfc.nasa.gov/14349/';
const STUDIO = "NASA's Scientific Visualization Studio: Christina Brooke Mitchell, Angel Kumari, Michelle Handleman";

export const SOURCES: Source[] = [
  { files: 'talk', title: 'Amber Straughn new image', author: STUDIO, url: `${COMMONS}${WEBB}Amber_Straughn_new_image).webm`, origin: SVS, licence: 'Public domain (PD NASA)',
    shows: { en: 'First answer of the interview with astrophysicist Dr. Amber Straughn', pl: 'Pierwsza odpowiedź z wywiadu z astrofizyczką dr Amber Straughn' },
    changes: { en: 'One passage of 15 seconds. The violet of the studio wall is muted, contrast and loudness are set.', pl: 'Fragment 15 sekund. Fiolet ściany studia jest przygaszony, ustawiono kontrast i głośność.' } },
  { files: 'talk', picture: '/shots/look-plate.webp', title: 'Amber Straughn Canned Interview JWST 2023', author: STUDIO, url: `${COMMONS}${WEBB}Amber_Straughn_Canned_Interview_JWST_2023).webm`, origin: SVS, licence: 'Public domain (PD NASA)',
    shows: { en: 'Second answer of the same interview', pl: 'Druga odpowiedź z tego samego wywiadu' },
    changes: { en: 'Two passages, 8 and 6 seconds, with the part between them left out. Colour and loudness as above.', pl: 'Dwa fragmenty, 8 i 6 sekund, bez części pomiędzy nimi. Kolor i głośność jak wyżej.' } },
  { files: 'suits, lift, mirror', title: 'JWSTAnniversary B-roll', author: STUDIO, url: `${COMMONS}${WEBB}JWSTAnniversary_B-roll).webm`, origin: SVS, licence: 'Public domain (PD NASA)',
    shows: { en: 'The telescope and its engineers in the clean room', pl: 'Teleskop i inżynierowie w hali montażu' },
    changes: { en: 'Three shots of 5.5 seconds, scaled to 720p, light colour correction.', pl: 'Trzy ujęcia po 5,5 sekundy, zmniejszone do 720p, z lekką korektą koloru.' } },
  { files: 'stars', title: 'New (Rho Ophiuchi, first anniversary image of Webb)', author: 'NASA, ESA, CSA, STScI, Klaus Pontoppidan (STScI)', url: `${COMMONS}${WEBB}New).webm`, origin: SVS, licence: 'Public domain (PD NASA)',
    shows: { en: 'The region of new stars that the interview is about', pl: 'Obszar narodzin gwiazd, o którym mowa w wywiadzie' },
    changes: { en: 'The last 4.5 seconds, scaled to 720p.', pl: 'Ostatnie 4,5 sekundy, zmniejszone do 720p.' } },
  { files: 'presenter', title: 'All of this filming of Anna is just for a few seconds in an upcoming video!', author: 'VOA Learning English', url: `${COMMONS}All_of_this_filming_of_Anna_is_just_for_a_few_seconds_in_an_upcoming_video!.webm`, licence: 'Public domain (PD VOA)',
    shows: { en: 'A presenter with binoculars in front of a real green screen', pl: 'Prezenterka z lornetką przed prawdziwym zielonym tłem' },
    changes: { en: 'Five seconds without sound, cropped to the person and the cloth. The yellow ground behind her in the sample was made for ReelCut.', pl: 'Pięć sekund bez dźwięku, wykadrowane do osoby i tła. Żółte tło, na którym stoi w przykładzie, powstało na potrzeby ReelCut.' } },
  { files: 'music', title: 'Erik Satie, Gymnopédie No. 1', author: 'Robin Alciatore (Musopen)', url: `${COMMONS}Erik_Satie_-_gymnopedies_-_la_1_ere._lent_et_douloureux.ogg`, origin: 'https://musopen.org/', licence: 'Public domain (PD author)',
    shows: { en: 'The piano under the voice', pl: 'Fortepian pod głosem' },
    changes: { en: 'The first 40 seconds with a fade at the end.', pl: 'Pierwsze 40 sekund z wyciszeniem na końcu.' } },
  { files: 'engines, launch, eye, lab, dome, canal, arm, tower, hall', title: 'Tears of Steel', author: '(CC) Blender Foundation | mango.blender.org', url: 'https://mango.blender.org/', origin: 'https://mango.blender.org/sharing/', licence: 'CC BY 3.0', terms: 'https://creativecommons.org/licenses/by/3.0/',
    shows: { en: 'Nine shots of the trailer, from an open film about people and robots in Amsterdam', pl: 'Dziewięć ujęć zwiastuna z otwartego filmu o ludziach i robotach w Amsterdamie' },
    changes: { en: 'Shots of 2.4 to 6.9 seconds from the 720p version, without their sound. Order, lengths, music and titles in the sample are ours.', pl: 'Ujęcia od 2,4 do 6,9 sekundy z wersji 720p, bez dźwięku. Kolejność, długości, muzyka i napisy w przykładzie są nasze.' } },
  { files: 'score', title: 'A Mission', author: 'Kevin MacLeod (incompetech.com)', url: 'https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100343', licence: 'CC BY 4.0', terms: 'https://creativecommons.org/licenses/by/4.0/',
    shows: { en: 'The orchestra under the trailer', pl: 'Orkiestra pod zwiastunem' },
    changes: { en: '26 seconds from the middle of the piece, with a fade at the end.', pl: '26 sekund ze środka utworu, z wyciszeniem na końcu.' } },
];

export const CREDITS: Record<Locale, { meta: { title: string; description: string }; name: string; h1: string; lead: string; note: [string, string][]; head: string[]; open: string; source: string }> = {
  en: {
    meta: { title: 'Sources of the sample recordings | ReelCut', description: 'Who made the interview, the film shots, the green screen clip and the music in the ReelCut sample projects, on which terms, and what was changed.' },
    name: 'Sources', h1: 'Who filmed the sample projects', lead: 'Two sample projects: an interview from recordings in the public domain, and a trailer from an open film that may be reused when its makers are named. The words in the transcript are the words that are said, at the moment they are said.',
    head: ['Recording', 'Made by', 'Terms', 'What was changed'], open: 'File page', source: 'Original',
    note: [
      ['No endorsement', 'NASA, ESA, CSA, STScI, Voice of America, Musopen, the Blender Foundation, Kevin MacLeod and the people in the recordings have no part in ReelCut and do not recommend it. Their work is shown as an example of footage that can be edited here.'],
      ['Using the clips yourself', 'The files may be used again. The film shots and the orchestra ask for one thing: name the author, the licence and your changes, as this page does. When a person can be recognised, their name and likeness stay theirs: read the media guidelines of NASA before you use such a shot in advertising.'],
    ],
  },
  pl: {
    meta: { title: 'Źródła nagrań z przykładowego projektu | ReelCut', description: 'Kto nagrał wywiad, ujęcia filmowe, klip na zielonym tle i muzykę w przykładowych projektach ReelCut, na jakich zasadach i co zostało zmienione.' },
    name: 'Źródła', h1: 'Kto nagrał przykładowe projekty', lead: 'Przykłady są dwa: wywiad z nagrań należących do domeny publicznej i zwiastun z otwartego filmu, którego wolno używać, gdy poda się twórców. Słowa w zapisie to dokładnie te, które padają, i w chwili, w której padają.',
    head: ['Nagranie', 'Autor', 'Zasady', 'Co zmieniono'], open: 'Strona pliku', source: 'Oryginał',
    note: [
      ['Bez poparcia', 'NASA, ESA, CSA, STScI, Voice of America, Musopen, Blender Foundation, Kevin MacLeod i osoby z nagrań nie mają związku z ReelCut i go nie polecają. Ich praca jest tu przykładem materiału, który można zmontować.'],
      ['Gdy chcesz użyć tych klipów', 'Plików można używać dalej. Ujęcia z filmu i orkiestra mają jeden warunek: podaj autora, licencję i swoje zmiany, tak jak na tej stronie. Jeśli widać na nich konkretną osobę, jej nazwisko i wizerunek należą do niej: przed użyciem takiego ujęcia w reklamie przeczytaj zasady NASA dla mediów.'],
    ],
  },
};

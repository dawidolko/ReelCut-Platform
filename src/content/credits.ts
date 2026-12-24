/* Where every recording of the sample project comes from, on what terms, and what was changed in it. */
import type { Locale } from '../lib/project.ts';

type Source = { files: string; picture?: string; title: string; author: string; url: string; origin?: string; licence: string; changes: Record<Locale, string>; shows: Record<Locale, string> };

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
];

export const CREDITS: Record<Locale, { meta: { title: string; description: string }; name: string; h1: string; lead: string; note: [string, string][]; head: string[]; open: string; source: string }> = {
  en: {
    meta: { title: 'Sources of the sample recordings | ReelCut', description: 'Who made the interview, the telescope shots, the green screen clip and the piano in the ReelCut sample project, under which terms, and what was changed.' },
    name: 'Sources', h1: 'Who filmed the sample project', lead: 'Every recording you see on this site is real and in the public domain. The words in the transcript are the words that are said, at the moment they are said.',
    head: ['Recording', 'Made by', 'Terms', 'What was changed'], open: 'File page', source: 'Original',
    note: [
      ['No endorsement', 'NASA, ESA, CSA, STScI, Voice of America, Musopen and the people in the recordings have no part in ReelCut and do not recommend it. Their work is shown as an example of footage that can be edited here.'],
      ['Using the clips yourself', 'The files may be used again. When a person can be recognised, their name and likeness stay theirs: read the media guidelines of NASA before you use such a shot in advertising.'],
    ],
  },
  pl: {
    meta: { title: 'Źródła nagrań z przykładowego projektu | ReelCut', description: 'Kto nagrał wywiad, ujęcia teleskopu, klip na zielonym tle i fortepian w przykładowym projekcie ReelCut, na jakich zasadach i co zostało zmienione.' },
    name: 'Źródła', h1: 'Kto nagrał przykładowy projekt', lead: 'Każde nagranie na tej stronie jest prawdziwe i należy do domeny publicznej. Słowa w zapisie to dokładnie te, które padają, i w chwili, w której padają.',
    head: ['Nagranie', 'Autor', 'Zasady', 'Co zmieniono'], open: 'Strona pliku', source: 'Oryginał',
    note: [
      ['Bez poparcia', 'NASA, ESA, CSA, STScI, Voice of America, Musopen i osoby z nagrań nie mają związku z ReelCut i go nie polecają. Ich praca jest tu przykładem materiału, który można zmontować.'],
      ['Gdy chcesz użyć tych klipów', 'Plików można używać dalej. Jeśli widać na nich konkretną osobę, jej nazwisko i wizerunek należą do niej: przed użyciem takiego ujęcia w reklamie przeczytaj zasady NASA dla mediów.'],
    ],
  },
};

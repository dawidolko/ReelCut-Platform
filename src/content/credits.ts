/* Where every recording of the sample project comes from, on what terms, and what was changed in it. */
import type { Locale } from '../lib/project.ts';

type Source = { files: string; picture?: string; terms?: string; title: string; author: string; url: string; origin?: string; licence: string; changes: Record<Locale, string>; shows: Record<Locale, string> };

const COMMONS = 'https://commons.wikimedia.org/wiki/File:';
/** A page of the image and video library of NASA. */
const NASA = (id: string) => `https://images.nasa.gov/details/${encodeURIComponent(id)}`;
const PD = 'Public domain (PD NASA)';

export const SOURCES: Source[] = [
  { files: 'count', title: 'Artemis II Live Launch Coverage, 1080p (Part 1 of 2)', author: 'NASA, Kennedy Space Center', url: NASA('KSC-20260401-VP-JCR01-0001-Artemis_II_Live_Launch_Coverage_1080p-Part1of2-M19183'), licence: PD,
    shows: { en: 'The last half minute before the launch of Artemis II on 1 April 2026, with the voice of the launch commentator', pl: 'Ostatnie pół minuty przed startem Artemis II 1 kwietnia 2026, z głosem komentatora' },
    changes: { en: 'Forty seconds. Two camera views are enlarged so that they fill the frame, contrast, colour and loudness are set.', pl: 'Czterdzieści sekund. Dwa ujęcia z kamer przy rakiecie są powiększone do pełnego kadru, ustawiono kontrast, kolor i głośność.' } },
  { files: 'count', picture: '/sample/count.webp', title: 'Artemis II Test Flight Mission Launch Highlights', author: 'NASA, Kennedy Space Center', url: NASA('KSC-20260401-VP-MWC01-001-ARTEMISII-LAUNCH-HIGHLIGHTS-1080'), licence: PD,
    shows: { en: 'The picture from the last seconds of the count onwards', pl: 'Obraz od ostatnich sekund odliczania' },
    changes: { en: 'Fourteen seconds of picture, laid under the live commentary at the same moment, because the picture of the live broadcast breaks off there.', pl: 'Czternaście sekund obrazu, podłożonych pod komentarz na żywo w tej samej chwili, bo obraz transmisji się tam urywa.' } },
  { files: 'crew', title: 'Artemis II Live Launch Coverage, C7 Exit Walkout', author: 'NASA, Kennedy Space Center', url: NASA('KSC-20260401-MH-AJN01-0001-Artemis_II_Launch_ISO_C7_Exit_Walkout_4K'), licence: PD,
    shows: { en: 'Reid Wiseman, Victor Glover, Christina Koch and Jeremy Hansen walk out to the launch', pl: 'Reid Wiseman, Victor Glover, Christina Koch i Jeremy Hansen wychodzą na start' },
    changes: { en: 'Five and a half seconds without sound, light colour correction.', pl: 'Pięć i pół sekundy bez dźwięku, z lekką korektą koloru.' } },
  { files: 'pad', title: 'Artemis II at Pad, sunset', author: 'NASA', url: NASA('SLS_KSC_01282026_ART II at Pad sunset anamorphic'), licence: PD,
    shows: { en: 'The rocket on the launch pad in January 2026', pl: 'Rakieta na stanowisku startowym w styczniu 2026' },
    changes: { en: 'Six seconds, cropped from a wide frame to 16:9.', pl: 'Sześć sekund, wykadrowane z szerokiego obrazu do 16:9.' } },
  { files: 'climb', title: 'Artemis II Live Launch Coverage, UAS / Drone', author: 'NASA, Kennedy Space Center', url: NASA('KSC-20260401-MH-JMB01-0001-Artemis_II_Launch_UAS_4K-M19183'), licence: PD,
    shows: { en: 'The same launch seen from a drone', pl: 'Ten sam start widziany z drona' },
    changes: { en: 'Six seconds without sound, light colour correction.', pl: 'Sześć sekund bez dźwięku, z lekką korektą koloru.' } },
  { files: 'moon', title: 'Goodnight, Earth', author: 'NASA', url: NASA('art002m1200962241_Goodnight-Earth'), licence: PD,
    shows: { en: 'Earth sets behind the Moon, filmed from Orion', pl: 'Ziemia zachodzi za Księżycem, nagranie ze statku Orion' },
    changes: { en: 'Twenty-six seconds played four times faster, with the noise reduced.', pl: 'Dwadzieścia sześć sekund odtworzone cztery razy szybciej, ze zmniejszonym szumem.' } },
  { files: 'presenter', title: 'All of this filming of Anna is just for a few seconds in an upcoming video!', author: 'VOA Learning English', url: `${COMMONS}All_of_this_filming_of_Anna_is_just_for_a_few_seconds_in_an_upcoming_video!.webm`, licence: 'Public domain (PD VOA)',
    shows: { en: 'A presenter with binoculars in front of a real green screen', pl: 'Prezenterka z lornetką przed prawdziwym zielonym tłem' },
    changes: { en: 'Five seconds without sound, cropped to the person and the cloth. The yellow ground behind her in the sample was made for ReelCut.', pl: 'Pięć sekund bez dźwięku, wykadrowane do osoby i tła. Żółte tło, na którym stoi w przykładzie, powstało na potrzeby ReelCut.' } },
  { files: 'music', title: 'Erik Satie, Gymnopédie No. 1', author: 'Robin Alciatore (Musopen)', url: `${COMMONS}Erik_Satie_-_gymnopedies_-_la_1_ere._lent_et_douloureux.ogg`, origin: 'https://musopen.org/', licence: 'Public domain (PD author)',
    shows: { en: 'The piano under the launch and the green screen', pl: 'Fortepian pod startem rakiety i pod zielonym tłem' },
    changes: { en: 'The first 46 seconds with a fade at the end.', pl: 'Pierwsze 46 sekund z wyciszeniem na końcu.' } },
  { files: 'engines, launch, eye, lab, dome, canal, arm, tower, hall', title: 'Tears of Steel', author: '(CC) Blender Foundation | mango.blender.org', url: 'https://mango.blender.org/', origin: 'https://mango.blender.org/sharing/', licence: 'CC BY 3.0', terms: 'https://creativecommons.org/licenses/by/3.0/',
    shows: { en: 'Nine shots of the trailer, from an open film about people and robots in Amsterdam', pl: 'Dziewięć ujęć zwiastuna z otwartego filmu o ludziach i robotach w Amsterdamie' },
    changes: { en: 'Shots of 2.4 to 6.9 seconds from the version 1920 pixels wide, without their sound. Order, lengths, music and titles in the sample are ours.', pl: 'Ujęcia od 2,4 do 6,9 sekundy z wersji o szerokości 1920 pikseli, bez dźwięku. Kolejność, długości, muzyka i napisy w przykładzie są nasze.' } },
  { files: 'score', title: 'A Mission', author: 'Kevin MacLeod (incompetech.com)', url: 'https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100343', licence: 'CC BY 4.0', terms: 'https://creativecommons.org/licenses/by/4.0/',
    shows: { en: 'The orchestra under the trailer', pl: 'Orkiestra pod zwiastunem' },
    changes: { en: '26 seconds from the middle of the piece, with a fade at the end.', pl: '26 sekund ze środka utworu, z wyciszeniem na końcu.' } },
];

export const CREDITS: Record<Locale, { meta: { title: string; description: string }; name: string; h1: string; lead: string; note: [string, string][]; head: string[]; open: string; source: string }> = {
  en: {
    meta: { title: 'Sources of the sample recordings | ReelCut', description: 'Who made the rocket launch, the film shots, the green screen clip and the music in the ReelCut sample projects, on which terms, and what was changed.' },
    name: 'Sources', h1: 'Who filmed the sample projects', lead: 'Three sample projects: a rocket launch and a green screen from recordings in the public domain, and a trailer from an open film that may be reused when its makers are named. The words in the transcript are the words that are said, at the moment they are said.',
    head: ['Recording', 'Made by', 'Terms', 'What was changed'], open: 'File page', source: 'Original',
    note: [
      ['No endorsement', 'NASA, Voice of America, Musopen, the Blender Foundation, Kevin MacLeod and the people in the recordings have no part in ReelCut and do not recommend it. Their work is shown as an example of footage that can be edited here.'],
      ['Using the clips yourself', 'The files may be used again. The film shots and the orchestra ask for one thing: name the author, the licence and your changes, as this page does. When a person can be recognised, their name and likeness stay theirs: read the media guidelines of NASA before you use such a shot in advertising.'],
    ],
  },
  pl: {
    meta: { title: 'Źródła nagrań z przykładowego projektu | ReelCut', description: 'Kto nagrał start rakiety, ujęcia filmowe, klip na zielonym tle i muzykę w przykładowych projektach ReelCut, na jakich zasadach i co zostało zmienione.' },
    name: 'Źródła', h1: 'Kto nagrał przykładowe projekty', lead: 'Przykłady są trzy: start rakiety i zielone tło z nagrań należących do domeny publicznej oraz zwiastun z otwartego filmu, którego wolno używać, gdy poda się twórców. Słowa w zapisie to dokładnie te, które padają, i w chwili, w której padają.',
    head: ['Nagranie', 'Autor', 'Zasady', 'Co zmieniono'], open: 'Strona pliku', source: 'Oryginał',
    note: [
      ['Bez poparcia', 'NASA, Voice of America, Musopen, Blender Foundation, Kevin MacLeod i osoby z nagrań nie mają związku z ReelCut i go nie polecają. Ich praca jest tu przykładem materiału, który można zmontować.'],
      ['Gdy chcesz użyć tych klipów', 'Plików można używać dalej. Ujęcia z filmu i orkiestra mają jeden warunek: podaj autora, licencję i swoje zmiany, tak jak na tej stronie. Jeśli widać na nich konkretną osobę, jej nazwisko i wizerunek należą do niej: przed użyciem takiego ujęcia w reklamie przeczytaj zasady NASA dla mediów.'],
    ],
  },
};

/* Home page and shared chrome copy, English and Polish. */
import type { Locale } from '../lib/project.ts';
import type { GroupId, JobId } from './routes.ts';

type Feature = { job: JobId; title: string; body: string; link: string; shots: [file: string, alt: string][] };
export type SiteCopy = {
  meta: { title: string; description: string };
  chrome: Record<'skip' | 'nav' | 'tools' | 'allTools' | 'phone' | 'privacy' | 'faq' | 'open' | 'openShort' | 'menu' | 'close' | 'toLight' | 'toDark' | 'footerLine' | 'product' | 'author' | 'code' | 'rights' | 'home' | 'theme' | 'browsers' | 'language', string> & { facts: string[]; other: { code: Locale; label: string }; support: { label: string; lead: string; install: string; newTab: string; hint: string; gh: string; bc: string } };
  groups: Record<GroupId, string>;
  hero: Record<'h1' | 'lead' | 'cta' | 'choose' | 'drop' | 'alt', string>;
  live: Record<'title' | 'words' | 'picture' | 'start' | 'hear' | 'hush' | 'play' | 'pause' | 'position' | 'cutAll' | 'reset' | 'back' | 'gone' | 'loading' | 'failed' | 'open' | 'credit' | 'sources', string>;
  trailer: Record<'title' | 'body' | 'alt' | 'open' | 'credit', string>;
  way: { title: string; body: string; steps: [string, string][]; alt: string; pause: string; play: string; learn: string; learnNote: string };
  functions: { title: string; body: string; head: [string, string, string]; rows: [string, string, string][] };
  browsers: { meta: { title: string; description: string }; name: string; h1: string; lead: string; here: string; hereNote: string; checks: Record<'mp4' | 'webm' | 'aac' | 'colour' | 'screen' | 'faces' | 'offline', string>; yes: string; no: string; table: { title: string; head: string[]; rows: string[][] }; notes: [string, string][] };
  tools: { title: string; body: string };
  features: Feature[];
  phone: { title: string; body: string; shots: [string, string][] };
  limits: { title: string; body: string; head: [string, string, string]; rows: [string, string, string][] };
  privacy: { title: string; body: string[] };
  faq: { title: string; items: [string, string][] };
  last: { title: string; body: string };
};

const en: SiteCopy = {
  meta: {
    title: 'Online video editor with no upload, free | ReelCut',
    description: 'Drop a recording: ReelCut cuts the pauses, levels the sound, frames it for a phone and helps with captions. Free, in your browser, no upload.',
  },
  chrome: {
    skip: 'Skip to content', nav: 'Main navigation', tools: 'Tools', allTools: 'All tools', phone: 'On a phone', privacy: 'Privacy', faq: 'Questions', open: 'Open the editor', openShort: 'Editor', menu: 'Menu', close: 'Close', toLight: 'Switch to the light theme', toDark: 'Switch to the dark theme', theme: 'Theme', language: 'Language',
    facts: ['No upload', 'No account', 'No watermark', 'Open source, MIT licence'], other: { code: 'pl', label: 'Polski' },
    support: { label: 'Support', lead: 'Like it? Support development', install: 'Install app', newTab: '(opens in a new tab)', hint: 'On iPhone or iPad, tap Share, then Add to Home Screen.', gh: 'monthly or one-time', bc: 'one-time tip in PLN' },
    browsers: 'Browsers', footerLine: 'A video editor that works on your own device. Files are never sent anywhere.', product: 'Product', author: 'Author', code: 'Source code', rights: 'MIT licence.', home: 'Home',
  },
  groups: { talk: 'Speech', picture: 'Cut and picture', sound: 'Sound', save: 'Saving and recording' },
  hero: {
    h1: 'Online video editor that starts from what is said',
    lead: 'ReelCut cuts the pauses, takes off noise, levels the sound and frames the film for a phone, then puts it all on a real timeline. The file never leaves your device.',
    cta: 'Open the editor', choose: 'Choose a recording', drop: 'or drop it anywhere on this page', alt: 'The ReelCut editor with the words of a recording on the left, the picture in the middle and the timeline below',
  },
  live: {
    title: 'Click a word to cut it out of the film', words: 'Words of the launch commentator', picture: 'The Artemis II rocket lifts off from its pad in a cloud of smoke, with captions under the picture',
    start: 'Play with sound', hear: 'Turn the sound on', hush: 'Turn the sound off', play: 'Play', pause: 'Pause', position: 'Position in the film',
    cutAll: 'Cut what is marked', reset: 'Put it all back', back: 'Bring back', gone: 'Cut out', loading: 'Loading the film', failed: 'The film could not start here.', open: 'Open this project in the editor',
    credit: 'The real launch of Artemis II, with the live commentary, used as an example. NASA made the recordings and has no part in ReelCut. Nobody in them endorses it.', sources: 'Sources of the recordings',
  },
  trailer: {
    title: 'A film trailer, cut in the same window', body: 'Nine shots of the open film Tears of Steel, an orchestra and a title. Every cut stands on the beat. Open the project, change the order, the titles or the music, and save your own version.',
    alt: 'A trailer: rocket engines fire over a city, a scientist with a mechanical hand, a robot rises from an Amsterdam canal', open: 'Open the trailer in the editor',
    credit: 'Film: Tears of Steel, (CC) Blender Foundation, mango.blender.org, CC BY 3.0. Music: Kevin MacLeod, A Mission, CC BY 4.0.',
  },
  way: {
    title: 'Three presses from a raw recording', body: 'You see each step and can undo it. Nothing is final until you export.',
    steps: [['Choose a recording', 'From your phone, camera or a meeting. It opens in place, whatever its size.'], ['Press "Do it"', 'Pauses, noise, loudness and the vertical frame are done at once. With the words pasted in or opened from subtitles, hesitations go too and captions appear.'], ['Export', 'An MP4 made on your device, with no watermark.']],
    alt: 'A recording of the editor: a raw clip becomes a vertical film with captions', pause: 'Pause the recording', play: 'Play the recording', learn: 'Start the tutorial', learnNote: 'Seven steps on a real film, about a minute. Nothing to install and no account.',
  },
  functions: {
    title: 'What is in it', body: 'Facts about this program only. The last column says where each function ends.',
    head: ['Function', 'What it does', 'Where it ends'],
    rows: [
      ['Edit by text', 'Deleting a word cuts picture and sound together', 'The words come from you or from subtitles; a speech model is prepared but not installed'],
      ['Tidying speech', 'Marks hesitations, repeats, empty phrases and pauses', 'Polish and English'],
      ['Captions', '18 styles, accent on chosen words, SRT and VTT in and out', 'Your own styles are kept in this browser'],
      ['Highlights', 'Finds clips of 6 to 95 seconds and exports several at once', 'Gives reasons, not a forecast'],
      ['Vertical frame', 'Follows movement or a spot you point at, with keyframes to correct', 'Following faces works only where the browser can find them'],
      ['Layouts', 'Two people above each other, or a screen with a face under it', 'From one recording'],
      ['Checking a recording', 'Measures sound, light and colours, splits into scenes or parts with speech, mends in one press', 'Distorted sound can be named, not repaired'],
      ['Sound', 'Noise reduction, gate, ten voices from podcast to telephone, -14 LUFS, music lowered under speech, cuts on the beat', 'Steady noise only'],
      ['Picture', 'Automatic light and colour, colour wheels, 21 looks, sharpness, glow, grain, green screen, crop, speed ramps, keyframes', 'Needs WebGL'],
      ['Timeline', 'Any number of tracks, snapping, transitions, markers, full undo', 'Long 4K projects need a strong computer'],
      ['Recording', 'Screen, camera and voice over', 'Phones cannot record the screen from a web page'],
      ['Export', 'MP4, WebM, GIF, PNG, M4A and WAV, up to 4K, in a queue', 'Formats depend on the browser'],
    ],
  },
  tools: { title: 'What do you need to do?', body: 'Each page explains one job, with the settings that matter, and opens the editor ready for it.' },
  features: [
    { job: 'subtitles', title: 'Captions with a look of their own', body: 'Eighteen styles, from a quiet film subtitle to one large word at a time. Words light up as they are spoken, a press accents the one that matters, and short words never hang at the end of a line. Save your own style for the next film.', link: 'How to add subtitles', shots: [['look-editorial', 'Four astronauts in orange suits with captions in a serif'], ['look-loud', 'Rocket engines at full thrust with large narrow capitals'], ['look-plate', 'The liftoff with captions in the Plate style, the spoken word on a red plate']] },
    { job: 'clips', title: 'Short clips out of a long talk', body: 'ReelCut looks for whole statements that stand on their own and tells you why it picked them: a question at the start, a number, livelier speech, a clean end. Play them, keep the good ones and export all of them as vertical files.', link: 'How to make short clips', shots: [['tall-1', 'A vertical clip of the launch with captions'], ['tall-2', 'The same clip a moment later, with the rocket in the air'], ['tall-3', 'A second vertical clip from the same recording']] },
    { job: 'greenscreen', title: 'A green screen without a studio program', body: 'Pick the colour behind your subject and it is gone, with a soft edge and the green cleaned off the outline. Put the result over any other clip, move it with the mouse and animate it with keyframes.', link: 'How to key out a background', shots: [['green-before', 'A presenter with binoculars filmed in front of a green cloth'], ['green-after-en', 'The same presenter cut out and placed on a plain yellow ground with the words Any background']] },
  ],
  phone: { title: 'The same project on a phone', body: 'Tools sit in a bar under your thumb, handles are large enough for a finger, and the preview fills the screen when you want to watch. It installs like an app and opens without a network connection.', shots: [['timeline', 'The phone layout with preview, timeline and tool bar'], ['captions', 'Editing captions in a sheet on a phone'], ['export', 'Export settings on a phone']] },
  limits: {
    title: 'What it can open and save', body: 'ReelCut uses the video codecs already in your browser, so the list depends a little on the device. The export window greys out what yours cannot do.',
    head: ['Job', 'What works', 'Good to know'],
    rows: [
      ['Opening video', 'MP4, WebM and usually MOV', 'The file plays if the browser can play it. HEVC from an iPhone opens in Safari and in many Chrome versions.'],
      ['Saving video', 'MP4 with H.264, HEVC, AV1 or VP9, and WebM', 'H.264 is there in Chrome, Edge and Safari. Without a fast encoder the file is recorded in real time.'],
      ['Size of the picture', '480p to 4K, 24 to 60 frames per second', '4K export is slow on a phone.'],
      ['GIF', 'Up to 30 seconds, 640 px wide', 'A GIF is far larger than an MP4 of the same clip.'],
      ['Sound', 'M4A or WAV, up to 600 MB per source file', 'Larger files keep their picture, but their sound cannot be edited.'],
    ],
  },
  browsers: {
    meta: { title: 'Which browsers run ReelCut, checked here | ReelCut', description: 'What the ReelCut video editor can do in Chrome, Edge, Safari, Firefox and on phones, with a check of the browser you are using now.' },
    name: 'Browsers', h1: 'What works in which browser', lead: 'ReelCut uses the video and sound tools that the browser already has. That is why it needs no upload, and also why the list of file types differs a little from one browser to another.',
    here: 'This browser', hereNote: 'Checked on your device just now. The result is not sent anywhere.',
    checks: { mp4: 'Saves MP4 with H.264', webm: 'Saves WebM with VP9', aac: 'Saves AAC sound', colour: 'Colour tools and green screen', screen: 'Records the screen', faces: 'Finds faces for the frame', offline: 'Works without a connection' }, yes: 'Yes', no: 'No',
    table: {
      title: 'Side by side', head: ['Function', 'Chrome and Edge', 'Safari', 'Firefox', 'Phones'],
      rows: [
        ['Editing, captions, cuts by text', 'Yes', 'From 16.4', 'Yes', 'Yes'],
        ['Fast MP4 export', 'Yes', 'From 26, earlier in real time', 'From 130, codecs depend on the system', 'Chrome, Safari from 26'],
        ['Sound in MP4', 'AAC, on Linux Opus', 'AAC from 26', 'Opus', 'As on a computer'],
        ['HEVC files from an iPhone', 'Where the graphics card reads them', 'Yes', 'Rarely', 'On most new devices'],
        ['Following a face', 'Rarely, on some systems', 'No', 'No', 'Chrome on Android'],
        ['Screen recording', 'Yes', 'Yes', 'Yes', 'No'],
        ['Installing as an app', 'Yes', 'Through Share or Add to Dock', 'No', 'Yes'],
      ],
    },
    notes: [['When the fast encoder is missing', 'The film is then played once from start to end and recorded in real time as WebM. It takes as long as the film, and the tab has to stay in view.'], ['Private windows', 'Editing works, but the browser forgets the project when the window is closed. Save the project as a file before that.'], ['Memory', 'The finished file has to fit in the memory of the device. On a phone keep long films at 720p; on a computer 1080p is safe for tens of minutes.']],
  },
  privacy: { title: 'Nothing is uploaded, and you can check', body: ['The site is a set of static files. There is no server that could receive a video, no account and no tracking script. Your project is kept in the storage of this browser; clearing the site data removes it.', 'To see for yourself, open the network panel of your browser while you edit, or switch off the connection after the page has loaded. The editor carries on.'] },
  faq: {
    title: 'Questions',
    items: [
      ['Is ReelCut really free?', 'Yes. There is no paid plan and no watermark. The code is open under the MIT licence, and people who like it can support the author.'],
      ['Does it write captions from speech by itself?', 'Not on this site yet. The editor is ready for a speech model that runs on your own device, but its files are not published here. Until then paste the text or open SRT or VTT, and ReelCut lays the words over the sound.'],
      ['Is my recording used to train anything?', 'No. It is never sent, so nobody but you has it. The suggestions are arithmetic on loudness and on the words you brought.'],
      ['Where are my projects?', 'In this browser, on this device. Save a project as a file to move it to another computer or to keep a backup.'],
      ['How large a file can I edit?', 'Video is read from the disk piece by piece, so several gigabytes can work. Sound is decoded into memory, which is why files over 600 MB lose their sound track in the editor.'],
      ['Which browser is best?', 'Current Chrome or Edge on a computer. Safari 16.4 and later can edit too; which formats it can save depends on its version, and the export window shows that.'],
    ],
  },
  last: { title: 'Open it and drop a recording in', body: 'Free, without an account, and the file stays on your device.' },
};

const pl: SiteCopy = {
  meta: {
    title: 'Montaż filmów online bez wysyłania plików | ReelCut',
    description: 'Upuść nagranie, a ReelCut wytnie pauzy, wyrówna dźwięk, wykadruje je na telefon i pomoże z napisami. Za darmo, w przeglądarce, bez wysyłania.',
  },
  chrome: {
    skip: 'Przejdź do treści', nav: 'Główna nawigacja', tools: 'Narzędzia', allTools: 'Wszystkie narzędzia', phone: 'Na telefonie', privacy: 'Prywatność', faq: 'Pytania', open: 'Otwórz edytor', openShort: 'Edytor', menu: 'Menu', close: 'Zamknij', toLight: 'Włącz jasny motyw', toDark: 'Włącz ciemny motyw', theme: 'Motyw', language: 'Język',
    facts: ['Bez wysyłania plików', 'Bez konta', 'Bez znaku wodnego', 'Otwarty kod, licencja MIT'], other: { code: 'en', label: 'English' },
    support: { label: 'Wsparcie', lead: 'Podoba się? Wesprzyj rozwój', install: 'Zainstaluj aplikację', newTab: '(otwiera się w nowej karcie)', hint: 'Na iPhonie lub iPadzie wybierz Udostępnij, potem Do ekranu początkowego.', gh: 'co miesiąc lub raz', bc: 'jednorazowo w złotych' },
    browsers: 'Przeglądarki', footerLine: 'Edytor wideo, który pracuje na Twoim urządzeniu. Pliki nigdzie nie są wysyłane.', product: 'Produkt', author: 'Autor', code: 'Kod źródłowy', rights: 'Licencja MIT.', home: 'Strona główna',
  },
  groups: { talk: 'Mowa', picture: 'Cięcie i obraz', sound: 'Dźwięk', save: 'Zapis i nagrywanie' },
  hero: {
    h1: 'Montaż filmów online, który zaczyna się od słów',
    lead: 'ReelCut wycina pauzy, usuwa szum, wyrównuje dźwięk i kadruje film na telefon, a potem układa wszystko na prawdziwej osi czasu. Plik nie opuszcza Twojego urządzenia.',
    cta: 'Otwórz edytor', choose: 'Wybierz nagranie', drop: 'albo upuść je w dowolnym miejscu strony', alt: 'Edytor ReelCut: po lewej słowa z nagrania, w środku obraz, pod spodem oś czasu',
  },
  live: {
    title: 'Kliknij słowo, a zniknie z filmu', words: 'Słowa komentatora, po angielsku', picture: 'Rakieta Artemis II rusza ze stanowiska w chmurze dymu, pod obrazem biegną napisy',
    start: 'Odtwórz z dźwiękiem', hear: 'Włącz dźwięk', hush: 'Wyłącz dźwięk', play: 'Odtwórz', pause: 'Zatrzymaj', position: 'Miejsce w filmie',
    cutAll: 'Wytnij zaznaczone', reset: 'Przywróć wszystko', back: 'Przywróć', gone: 'Wycięte', loading: 'Wczytuję film', failed: 'Film nie uruchomił się w tym miejscu.', open: 'Otwórz ten projekt w edytorze',
    credit: 'Prawdziwy start Artemis II z komentarzem na żywo, po angielsku, użyty jako przykład. Nagrała go NASA, która nie ma związku z ReelCut. Nikt z osób na nagraniach nie poleca tego programu.', sources: 'Źródła nagrań',
  },
  trailer: {
    title: 'Zwiastun filmu zmontowany w tym samym oknie', body: 'Dziewięć ujęć z otwartego filmu Tears of Steel, orkiestra i plansza z tytułem. Każde cięcie trafia w rytm. Otwórz projekt, zmień kolejność, napisy albo muzykę i zapisz własną wersję.',
    alt: 'Zwiastun: silniki rakiet ruszają nad miastem, naukowiec z mechaniczną dłonią, robot wynurza się z kanału w Amsterdamie', open: 'Otwórz zwiastun w edytorze',
    credit: 'Film: Tears of Steel, (CC) Blender Foundation, mango.blender.org, CC BY 3.0. Muzyka: Kevin MacLeod, A Mission, CC BY 4.0.',
  },
  way: {
    title: 'Trzy kliknięcia od surowego nagrania', body: 'Widzisz każdy krok i możesz go cofnąć. Nic nie jest ostateczne, dopóki nie wyeksportujesz.',
    steps: [['Wybierz nagranie', 'Z telefonu, kamery albo ze spotkania. Otwiera się na miejscu, niezależnie od rozmiaru.'], ['Naciśnij „Zrób to”', 'Pauzy, szum, głośność i pionowy kadr załatwisz naraz. Gdy wkleisz tekst lub otworzysz napisy, znikną też zająknięcia, a w kadrze pojawią się napisy.'], ['Wyeksportuj', 'Plik MP4 powstaje na Twoim urządzeniu, bez znaku wodnego.']],
    alt: 'Nagranie edytora: surowy klip staje się pionowym filmem z napisami', pause: 'Zatrzymaj nagranie', play: 'Odtwórz nagranie', learn: 'Włącz samouczek', learnNote: 'Siedem kroków na prawdziwym filmie, około minuty. Bez instalacji i bez konta.',
  },
  functions: {
    title: 'Co jest w środku', body: 'Same fakty o tym programie. Ostatnia kolumna mówi, gdzie kończy się dana funkcja.',
    head: ['Funkcja', 'Co robi', 'Gdzie się kończy'],
    rows: [
      ['Montaż przez tekst', 'Usunięcie słowa tnie razem obraz i dźwięk', 'Słowa pochodzą od Ciebie lub z napisów; model mowy jest przygotowany, ale nie zainstalowany'],
      ['Porządki w mowie', 'Zaznacza zająknięcia, powtórzenia, wtrącenia i pauzy', 'Polski i angielski'],
      ['Napisy', '18 stylów, wyróżnienie wybranych słów, odczyt i zapis SRT oraz VTT', 'Własne style zostają w tej przeglądarce'],
      ['Fragmenty', 'Znajduje klipy od 6 do 95 sekund i zapisuje kilka naraz', 'Podaje powody, nie prognozę'],
      ['Pionowy kadr', 'Idzie za ruchem albo wskazanym punktem, klatki kluczowe można poprawić', 'Śledzenie twarzy tylko tam, gdzie przeglądarka umie je znaleźć'],
      ['Układy', 'Dwie osoby jedna nad drugą albo ekran z twarzą pod spodem', 'Z jednego nagrania'],
      ['Sprawdzenie nagrania', 'Mierzy dźwięk, światło i kolory, dzieli na sceny lub fragmenty z głosem, poprawia jednym przyciskiem', 'Przesterowanie potrafi wskazać, ale nie naprawi'],
      ['Dźwięk', 'Usuwanie szumu, bramka, dziesięć brzmień głosu od podcastu po telefon, -14 LUFS, muzyka cichsza pod głosem, cięcia w rytmie', 'Tylko stały szum'],
      ['Obraz', 'Automatyczne światło i kolory, koła barw, 21 filtrów, ostrość, poświata, ziarno, zielone tło, kadrowanie, zmienne tempo, klatki kluczowe', 'Potrzebuje WebGL'],
      ['Oś czasu', 'Dowolna liczba ścieżek, przyciąganie, przejścia, znaczniki, pełne cofanie', 'Długie projekty 4K potrzebują mocnego komputera'],
      ['Nagrywanie', 'Ekran, kamera i lektor', 'Telefony nie pozwalają stronom nagrywać ekranu'],
      ['Eksport', 'MP4, WebM, GIF, PNG, M4A i WAV, do 4K, w kolejce', 'Formaty zależą od przeglądarki'],
    ],
  },
  tools: { title: 'Co chcesz zrobić?', body: 'Każda strona tłumaczy jedno zadanie, podaje ustawienia, które mają znaczenie, i otwiera edytor gotowy do pracy.' },
  features: [
    { job: 'subtitles', title: 'Napisy z własnym charakterem', body: 'Osiemnaście stylów, od spokojnego napisu filmowego po jedno duże słowo naraz. Słowa podświetlają się w chwili, gdy padają, jedno kliknięcie wyróżnia to najważniejsze, a krótkie spójniki nie wiszą na końcu wiersza. Własny styl zapiszesz na następny film.', link: 'Jak dodać napisy do filmu', shots: [['look-editorial', 'Czworo astronautów w pomarańczowych skafandrach z napisem krojem szeryfowym'], ['look-loud', 'Silniki rakiety przy pełnym ciągu z dużymi, wąskimi wersalikami'], ['look-plate', 'Start rakiety z napisami, w których wypowiadane słowo leży na czerwonej płytce']] },
    { job: 'clips', title: 'Krótkie klipy z długiej rozmowy', body: 'ReelCut szuka całych wypowiedzi, które bronią się same, i mówi, dlaczego je wybrał: pytanie na początku, liczba, żywsza mowa, czyste zakończenie. Odtwórz je, zostaw dobre i zapisz wszystkie jako pionowe pliki.', link: 'Jak zrobić krótkie klipy', shots: [['tall-1', 'Pionowy klip ze startu z napisami'], ['tall-2', 'Ten sam klip chwilę później, z rakietą w powietrzu'], ['tall-3', 'Drugi pionowy klip z tego samego nagrania']] },
    { job: 'greenscreen', title: 'Zielone tło bez programu ze studia', body: 'Wskaż kolor za postacią, a zniknie, z miękką krawędzią i bez zielonej poświaty na konturze. Połóż wynik na innym ujęciu, przesuń go myszą i ożyw klatkami kluczowymi.', link: 'Jak usunąć zielone tło', shots: [['green-before', 'Prezenterka z lornetką nagrana na tle zielonej tkaniny'], ['green-after-pl', 'Ta sama prezenterka wycięta i postawiona na gładkim żółtym tle z napisem Dowolne tło']] },
  ],
  phone: { title: 'Ten sam projekt na telefonie', body: 'Narzędzia leżą w pasku pod kciukiem, uchwyty mieszczą się pod palcem, a podgląd wypełnia ekran, gdy chcesz obejrzeć całość. ReelCut instaluje się jak aplikacja i otwiera się bez sieci.', shots: [['timeline', 'Układ na telefon: podgląd, oś czasu i pasek narzędzi'], ['captions', 'Poprawianie napisów w wysuwanym panelu na telefonie'], ['export', 'Ustawienia eksportu na telefonie']] },
  limits: {
    title: 'Co otworzy i co zapisze', body: 'ReelCut korzysta z kodeków, które Twoja przeglądarka już ma, dlatego lista zależy trochę od urządzenia. Okno eksportu wyszarza to, czego Twoja nie potrafi.',
    head: ['Zadanie', 'Co działa', 'Warto wiedzieć'],
    rows: [
      ['Otwieranie wideo', 'MP4, WebM i zwykle MOV', 'Plik się otworzy, jeśli przeglądarka umie go odtworzyć. HEVC z iPhone’a działa w Safari i w wielu wersjach Chrome.'],
      ['Zapis wideo', 'MP4 z H.264, HEVC, AV1 lub VP9 oraz WebM', 'H.264 jest w Chrome, Edge i Safari. Bez szybkiego kodera plik nagrywa się w czasie rzeczywistym.'],
      ['Wielkość obrazu', 'od 480p do 4K, od 24 do 60 klatek na sekundę', 'Eksport 4K na telefonie trwa długo.'],
      ['GIF', 'do 30 sekund, 640 px szerokości', 'GIF waży dużo więcej niż MP4 z tym samym ujęciem.'],
      ['Dźwięk', 'M4A lub WAV, do 600 MB na plik źródłowy', 'Większe pliki zachowują obraz, ale ich dźwięku nie da się montować.'],
    ],
  },
  browsers: {
    meta: { title: 'W jakiej przeglądarce działa ReelCut | ReelCut', description: 'Co edytor wideo ReelCut potrafi w Chrome, Edge, Safari, Firefoksie i na telefonie, razem ze sprawdzeniem przeglądarki, której teraz używasz.' },
    name: 'Przeglądarki', h1: 'Co działa w której przeglądarce', lead: 'ReelCut korzysta z narzędzi do obrazu i dźwięku, które przeglądarka już ma. Dlatego nie musi niczego wysyłać i dlatego lista typów plików trochę się między przeglądarkami różni.',
    here: 'Ta przeglądarka', hereNote: 'Sprawdzone przed chwilą na Twoim urządzeniu. Wynik nigdzie nie jest wysyłany.',
    checks: { mp4: 'Zapisuje MP4 z H.264', webm: 'Zapisuje WebM z VP9', aac: 'Zapisuje dźwięk AAC', colour: 'Narzędzia koloru i zielone tło', screen: 'Nagrywa ekran', faces: 'Znajduje twarze do kadrowania', offline: 'Działa bez połączenia' }, yes: 'Tak', no: 'Nie',
    table: {
      title: 'Obok siebie', head: ['Funkcja', 'Chrome i Edge', 'Safari', 'Firefox', 'Telefony'],
      rows: [
        ['Montaż, napisy, cięcie przez tekst', 'Tak', 'Od 16.4', 'Tak', 'Tak'],
        ['Szybki eksport MP4', 'Tak', 'Od 26, wcześniej w czasie rzeczywistym', 'Od 130, kodeki zależą od systemu', 'Chrome, Safari od 26'],
        ['Dźwięk w MP4', 'AAC, w Linuksie Opus', 'AAC od 26', 'Opus', 'Jak na komputerze'],
        ['Pliki HEVC z iPhone’a', 'Gdy czyta je karta graficzna', 'Tak', 'Rzadko', 'Na większości nowych urządzeń'],
        ['Śledzenie twarzy', 'Rzadko, w części systemów', 'Nie', 'Nie', 'Chrome na Androidzie'],
        ['Nagrywanie ekranu', 'Tak', 'Tak', 'Tak', 'Nie'],
        ['Instalacja jako aplikacja', 'Tak', 'Przez Udostępnij lub Dodaj do Docka', 'Nie', 'Tak'],
      ],
    },
    notes: [['Gdy nie ma szybkiego kodera', 'Film jest wtedy odtwarzany raz od początku do końca i nagrywany w czasie rzeczywistym jako WebM. Trwa to tyle, co sam film, a karta musi być widoczna.'], ['Okna prywatne', 'Montaż działa, ale po zamknięciu okna przeglądarka zapomina projekt. Wcześniej zapisz go do pliku.'], ['Pamięć', 'Gotowy plik musi zmieścić się w pamięci urządzenia. Na telefonie długie filmy zapisuj w 720p, a na komputerze 1080p jest bezpieczne przez kilkadziesiąt minut.']],
  },
  privacy: { title: 'Nic nie jest wysyłane i możesz to sprawdzić', body: ['Strona to zestaw statycznych plików. Nie ma serwera, który mógłby odebrać film, nie ma konta ani skryptów śledzących. Projekt leży w pamięci tej przeglądarki, a wyczyszczenie danych strony go usuwa.', 'Chcesz się przekonać? Otwórz w przeglądarce panel sieci podczas montażu albo wyłącz internet po wczytaniu strony. Edytor działa dalej.'] },
  faq: {
    title: 'Pytania',
    items: [
      ['Czy ReelCut jest naprawdę darmowy?', 'Tak. Nie ma płatnego planu ani znaku wodnego. Kod jest otwarty na licencji MIT, a kto chce, może wesprzeć autora.'],
      ['Czy sam zamieni mowę na napisy?', 'Na tej stronie jeszcze nie. Edytor jest gotowy na model mowy działający na Twoim urządzeniu, ale jego plików tu nie ma. Na razie wklej tekst albo otwórz SRT lub VTT, a ReelCut rozłoży słowa na dźwięku.'],
      ['Czy moje nagranie czegoś uczy?', 'Nie. Nigdzie nie jest wysyłane, więc ma je tylko Twoje urządzenie. Propozycje to zwykłe liczenie głośności i słów, które podasz.'],
      ['Gdzie są moje projekty?', 'W tej przeglądarce, na tym urządzeniu. Zapisz projekt do pliku, aby przenieść go na inny komputer albo mieć kopię.'],
      ['Jak duży plik mogę montować?', 'Wideo czytane jest z dysku po kawałku, więc kilka gigabajtów może działać. Dźwięk trafia w całości do pamięci, dlatego pliki powyżej 600 MB tracą w edytorze ścieżkę dźwiękową.'],
      ['Która przeglądarka jest najlepsza?', 'Aktualny Chrome lub Edge na komputerze. Safari od wersji 16.4 też montuje, a to, w jakich formatach zapisze plik, zależy od wersji i widać to w oknie eksportu.'],
    ],
  },
  last: { title: 'Otwórz i upuść nagranie', body: 'Za darmo, bez konta, a plik zostaje na Twoim urządzeniu.' },
};

export const SITE_COPY: Record<Locale, SiteCopy> = { en, pl };

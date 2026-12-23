/* Home page and shared chrome copy, English and Polish. */
import type { Locale } from '../lib/project.ts';
import type { GroupId, JobId } from './routes.ts';

type Feature = { job: JobId; title: string; body: string; link: string; alt: string };
export type SiteCopy = {
  meta: { title: string; description: string };
  chrome: Record<'skip' | 'nav' | 'tools' | 'allTools' | 'phone' | 'privacy' | 'faq' | 'open' | 'openShort' | 'menu' | 'close' | 'toLight' | 'toDark' | 'footerLine' | 'product' | 'author' | 'code' | 'rights' | 'home' | 'theme' | 'language', string> & { other: { code: Locale; label: string }; support: { label: string; lead: string; install: string; newTab: string; hint: string; gh: string; bc: string } };
  groups: Record<GroupId, string>;
  hero: Record<'h1' | 'lead' | 'cta' | 'sample' | 'alt' | 'pause' | 'play', string>;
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
    description: 'Edit video in your browser: tracks, captions, green screen, music, silence removal, MP4 and GIF export. No account, no upload, no watermark.',
  },
  chrome: {
    skip: 'Skip to content', nav: 'Main navigation', tools: 'Tools', allTools: 'All tools', phone: 'On a phone', privacy: 'Privacy', faq: 'Questions', open: 'Open the editor', openShort: 'Editor', menu: 'Menu', close: 'Close', toLight: 'Switch to the light theme', toDark: 'Switch to the dark theme', theme: 'Theme', language: 'Language',
    other: { code: 'pl', label: 'Polski' },
    support: { label: 'Support', lead: 'Like it? Support development', install: 'Install app', newTab: '(opens in a new tab)', hint: 'On iPhone or iPad, tap Share, then Add to Home Screen.', gh: 'monthly or one-time', bc: 'one-time tip in PLN' },
    footerLine: 'A video editor that works on your own device. Files are never sent anywhere.', product: 'Product', author: 'Author', code: 'Source code', rights: 'MIT licence.', home: 'Home',
  },
  groups: { cut: 'Cutting', picture: 'Picture', sound: 'Sound', save: 'Saving and recording' },
  hero: {
    h1: 'Online video editor that keeps your files at home',
    lead: 'Cut, caption, colour and mix on a real timeline with several tracks. Everything runs in this browser, so a two gigabyte recording opens without a two gigabyte upload.',
    cta: 'Open the editor', sample: 'Open the sample project', alt: 'The ReelCut editor playing a travel film with a title, captions, music and an overlay on separate tracks', pause: 'Pause the recording', play: 'Play the recording',
  },
  tools: { title: 'What do you need to do?', body: 'Each page explains one job, with the settings that matter, and opens the editor ready for it.' },
  features: [
    { job: 'subtitles', title: 'Captions that follow the voice', body: 'Open an SRT or VTT file, or paste the text and let ReelCut split it into timed lines. Each word can light up as it is spoken. Correct everything in one list, then change the style of all lines at once.', link: 'How to add subtitles', alt: 'The captions panel with styles and a list of timed lines next to the video' },
    { job: 'silence', title: 'Pauses marked before they are cut', body: 'ReelCut measures the loudness of your recording and shows every pause in red. Move three sliders until only the dead air is marked, then remove it all in one step. Captions and overlays move along.', link: 'How to remove silence', alt: 'Pauses marked red on the voice track, with threshold and length settings' },
    { job: 'greenscreen', title: 'A green screen without a studio program', body: 'Pick the colour behind your subject and it is gone, with a soft edge and the green cleaned off the outline. Put the result over any other clip, move it with the mouse and animate it with keyframes.', link: 'How to key out a background', alt: 'A toy boat filmed on green placed on top of a shot of the open sea' },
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
  privacy: { title: 'Nothing is uploaded, and you can check', body: ['The site is a set of static files. There is no server that could receive a video, no account and no tracking script. Your project is kept in the storage of this browser; clearing the site data removes it.', 'To see for yourself, open the network panel of your browser while you edit, or switch off the connection after the page has loaded. The editor carries on.'] },
  faq: {
    title: 'Questions',
    items: [
      ['Is ReelCut really free?', 'Yes. There is no paid plan and no watermark. The code is open under the MIT licence, and people who like it can support the author.'],
      ['Does it write captions from speech by itself?', 'No. That needs either a server or a very large download, and neither fits a tool that keeps files on your device. You can import SRT or VTT, or paste a text and have it timed.'],
      ['Where are my projects?', 'In this browser, on this device. Save a project as a file to move it to another computer or to keep a backup.'],
      ['How large a file can I edit?', 'Video is read from the disk piece by piece, so several gigabytes can work. Sound is decoded into memory, which is why files over 600 MB lose their sound track in the editor.'],
      ['Which browser is best?', 'Current Chrome or Edge on a computer. Safari 16.4 and later can edit too; which formats it can save depends on its version, and the export window shows that.'],
    ],
  },
  last: { title: 'Open it and drop a file in', body: 'Or start from the sample project and take it apart.' },
};

const pl: SiteCopy = {
  meta: {
    title: 'Montaż filmów online bez wysyłania plików | ReelCut',
    description: 'Darmowy edytor wideo w przeglądarce: ścieżki, napisy, zielone tło, muzyka, usuwanie ciszy, eksport MP4 i GIF. Bez konta i znaku wodnego.',
  },
  chrome: {
    skip: 'Przejdź do treści', nav: 'Główna nawigacja', tools: 'Narzędzia', allTools: 'Wszystkie narzędzia', phone: 'Na telefonie', privacy: 'Prywatność', faq: 'Pytania', open: 'Otwórz edytor', openShort: 'Edytor', menu: 'Menu', close: 'Zamknij', toLight: 'Włącz jasny motyw', toDark: 'Włącz ciemny motyw', theme: 'Motyw', language: 'Język',
    other: { code: 'en', label: 'English' },
    support: { label: 'Wsparcie', lead: 'Podoba się? Wesprzyj rozwój', install: 'Zainstaluj aplikację', newTab: '(otwiera się w nowej karcie)', hint: 'Na iPhonie lub iPadzie wybierz Udostępnij, potem Do ekranu początkowego.', gh: 'co miesiąc lub raz', bc: 'jednorazowo w złotych' },
    footerLine: 'Edytor wideo, który pracuje na Twoim urządzeniu. Pliki nigdzie nie są wysyłane.', product: 'Produkt', author: 'Autor', code: 'Kod źródłowy', rights: 'Licencja MIT.', home: 'Strona główna',
  },
  groups: { cut: 'Cięcie', picture: 'Obraz', sound: 'Dźwięk', save: 'Zapis i nagrywanie' },
  hero: {
    h1: 'Montaż filmów online, a pliki zostają u Ciebie',
    lead: 'Tnij, dodawaj napisy, poprawiaj kolor i miksuj dźwięk na prawdziwej osi czasu z wieloma ścieżkami. Wszystko działa w tej przeglądarce, więc nagranie o wadze dwóch gigabajtów otwiera się bez wysyłania dwóch gigabajtów.',
    cta: 'Otwórz edytor', sample: 'Otwórz przykładowy projekt', alt: 'Edytor ReelCut odtwarza film z podróży; tytuł, napisy, muzyka i nakładka leżą na osobnych ścieżkach', pause: 'Zatrzymaj nagranie', play: 'Odtwórz nagranie',
  },
  tools: { title: 'Co chcesz zrobić?', body: 'Każda strona tłumaczy jedno zadanie, podaje ustawienia, które mają znaczenie, i otwiera edytor gotowy do pracy.' },
  features: [
    { job: 'subtitles', title: 'Napisy, które idą za głosem', body: 'Otwórz plik SRT lub VTT albo wklej tekst, a ReelCut podzieli go na wiersze z czasami. Każde słowo może się podświetlać w chwili, gdy pada. Popraw wszystko na jednej liście i zmień styl wszystkich wierszy naraz.', link: 'Jak dodać napisy do filmu', alt: 'Panel napisów ze stylami i listą wierszy z czasami obok filmu' },
    { job: 'silence', title: 'Pauzy widać, zanim znikną', body: 'ReelCut mierzy głośność nagrania i zaznacza każdą pauzę na czerwono. Ustaw trzy suwaki tak, by zaznaczona była tylko cisza, i usuń ją jednym ruchem. Napisy i nakładki przesuną się razem z obrazem.', link: 'Jak usunąć ciszę z nagrania', alt: 'Pauzy zaznaczone na czerwono na ścieżce głosu oraz ustawienia progu i długości' },
    { job: 'greenscreen', title: 'Zielone tło bez programu ze studia', body: 'Wskaż kolor za postacią, a zniknie, z miękką krawędzią i bez zielonej poświaty na konturze. Połóż wynik na innym ujęciu, przesuń go myszą i ożyw klatkami kluczowymi.', link: 'Jak usunąć zielone tło', alt: 'Zabawkowa łódka nagrana na zielonym tle nałożona na ujęcie otwartego morza' },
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
  privacy: { title: 'Nic nie jest wysyłane i możesz to sprawdzić', body: ['Strona to zestaw statycznych plików. Nie ma serwera, który mógłby odebrać film, nie ma konta ani skryptów śledzących. Projekt leży w pamięci tej przeglądarki, a wyczyszczenie danych strony go usuwa.', 'Chcesz się przekonać? Otwórz w przeglądarce panel sieci podczas montażu albo wyłącz internet po wczytaniu strony. Edytor działa dalej.'] },
  faq: {
    title: 'Pytania',
    items: [
      ['Czy ReelCut jest naprawdę darmowy?', 'Tak. Nie ma płatnego planu ani znaku wodnego. Kod jest otwarty na licencji MIT, a kto chce, może wesprzeć autora.'],
      ['Czy sam zamieni mowę na napisy?', 'Nie. Wymaga to serwera albo bardzo dużego pobierania, a jedno i drugie nie pasuje do narzędzia, które trzyma pliki u Ciebie. Możesz wczytać SRT lub VTT albo wkleić tekst, który dostanie czasy.'],
      ['Gdzie są moje projekty?', 'W tej przeglądarce, na tym urządzeniu. Zapisz projekt do pliku, aby przenieść go na inny komputer albo mieć kopię.'],
      ['Jak duży plik mogę montować?', 'Wideo czytane jest z dysku po kawałku, więc kilka gigabajtów może działać. Dźwięk trafia w całości do pamięci, dlatego pliki powyżej 600 MB tracą w edytorze ścieżkę dźwiękową.'],
      ['Która przeglądarka jest najlepsza?', 'Aktualny Chrome lub Edge na komputerze. Safari od wersji 16.4 też montuje, a to, w jakich formatach zapisze plik, zależy od wersji i widać to w oknie eksportu.'],
    ],
  },
  last: { title: 'Otwórz i upuść plik', body: 'Albo zacznij od przykładowego projektu i rozbierz go na części.' },
};

export const SITE_COPY: Record<Locale, SiteCopy> = { en, pl };

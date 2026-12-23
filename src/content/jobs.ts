/* One landing page per job people search for: its own title, text, steps and answers. */
import type { Locale } from '../lib/project.ts';
import type { JobId } from './routes.ts';

export type Job = {
  name: string;
  summary: string;
  title: string;
  description: string;
  h1: string;
  lead: string;
  action: string;
  stepsTitle: string;
  steps: [string, string][];
  sections: [string, string][];
  faq: [string, string][];
};

const en: Record<JobId, Job> = {
  crop: {
    name: 'Crop video to 9:16',
    summary: 'Turn a wide recording into a vertical one without squashing it.',
    title: 'Crop video to 9:16 online, free and no upload',
    description: 'Crop a landscape video to vertical 9:16 for TikTok, Reels and Shorts. Drag and zoom the frame and pan with keyframes, in your browser.',
    h1: 'Crop a video to 9:16',
    lead: 'Put a vertical frame over your wide footage, drag it onto the subject and save a file that fills a phone screen.',
    action: 'Open the crop tool',
    stepsTitle: 'How to crop a video for a phone screen',
    steps: [
      ['Add your video', 'Drop the file onto the editor. It opens straight from your disk.'],
      ['Choose 9:16', 'Pick the vertical shape. 4:5, square and 16:9 are there too.'],
      ['Place the frame', 'Drag on the preview to move it and use the zoom slider to get closer.'],
      ['Save the file', 'Export MP4 at 720p or 1080p wide, ready to post.'],
    ],
    sections: [
      ['Follow a moving subject', 'One fixed frame loses anything that walks out of it. Move the playhead, drag the frame and add a keyframe; do it again later and the frame pans smoothly between them. Keyframes belong to their piece of footage, so they stay on the right picture after you trim.'],
      ['Nothing is stretched', 'Cropping takes a smaller rectangle from your picture, so faces keep their proportions. Zooming in far will soften the image, because there are fewer source pixels to work with: a 1080p landscape clip gives a 9:16 crop about 608 pixels wide.'],
    ],
    faq: [
      ['Can I keep the whole picture instead?', 'Choose the original shape. ReelCut crops to fill the chosen frame and does not add bars or a blurred background.'],
      ['Do I have to upload the video?', 'No. The crop happens on your device and the file is never sent anywhere.'],
      ['Will the sound stay?', 'Yes. Cropping changes the picture only.'],
    ],
  },
  trim: {
    name: 'Trim video',
    summary: 'Cut off the start and end, or take out the middle.',
    title: 'Trim video online, no upload and no watermark',
    description: 'Cut the start, end or middle of a video in your browser. Trim handles, split, snapping and undo on a timeline with waveform. Free.',
    h1: 'Trim a video online',
    lead: 'See the pictures and the sound on one timeline, pull the edges to where the good part starts, and save only that.',
    action: 'Open the trim tool',
    stepsTitle: 'How to trim a video',
    steps: [
      ['Add your video', 'Its thumbnails and waveform appear on the timeline.'],
      ['Drag the handles', 'Pull either edge of a piece. The edge snaps to the playhead and to other cuts.'],
      ['Split out the middle', 'Put the playhead where the mistake begins and press S, do the same where it ends, then delete the piece.'],
      ['Export', 'Save an MP4 with only what you kept.'],
    ],
    sections: [
      ['Precise enough for speech', 'Zoom the timeline in and the arrow keys move one frame at a time. The waveform shows where a sentence ends, so you can cut in the breath rather than in a word.'],
      ['Nothing is lost', 'Trimming only changes two numbers. Drag the edge back out and the footage returns, or undo with Ctrl or Command and Z.'],
    ],
    faq: [
      ['Does trimming re-encode the video?', 'Yes. The export draws the kept frames and encodes them again, which is what allows cuts at any frame, captions and cropping.'],
      ['Can I turn a piece off without deleting it?', 'Yes. A disabled piece stays on the timeline, hatched, and is left out of the export.'],
      ['Is there a watermark?', 'No.'],
    ],
  },
  silence: {
    name: 'Remove silence from video',
    summary: 'Cut the pauses out of a talking recording in one pass.',
    title: 'Remove silence from video online, free',
    description: 'Cut silent pauses out of a video automatically. Set the threshold and padding, preview what goes, then export. Runs in your browser.',
    h1: 'Remove silence from a video',
    lead: 'Recordings of talking are full of pauses. ReelCut finds them, shows them in red on the timeline and cuts them when you say so.',
    action: 'Open silence removal',
    stepsTitle: 'How to cut pauses automatically',
    steps: [
      ['Add the recording', 'The waveform is computed on your device.'],
      ['Set what counts as silence', 'Choose the loudness threshold and how long a pause must last.'],
      ['Check the preview', 'Red areas on the timeline are what will be removed, with the time you save.'],
      ['Cut and adjust', 'Apply it, then drag any edge that feels too tight, or undo.'],
    ],
    sections: [
      ['Padding keeps words whole', 'Speech fades in and out. Padding leaves a short breath on both sides of each pause, so the first and last sounds of a sentence are not clipped.'],
      ['When it works less well', 'This is loudness detection, not speech recognition. Music or steady traffic under the voice can hide pauses; raise the threshold, or cut those parts by hand.'],
    ],
    faq: [
      ['Will my captions move?', 'Yes. Captions already on the timeline move with their pictures, and those inside a removed pause are dropped.'],
      ['Can I undo it?', 'Yes, in one step.'],
      ['What threshold should I use?', 'Start at -38 dB. In a noisy room try -30 dB; for a quiet studio recording -45 dB.'],
    ],
  },
  subtitles: {
    name: 'Add subtitles to video',
    summary: 'Burn timed, animated captions into the picture.',
    title: 'Add subtitles to video online, free captions',
    description: 'Add captions to a video in your browser. Type them or import SRT/VTT, pick word by word styles, check safe zones and export MP4.',
    h1: 'Add subtitles to a video',
    lead: 'Most people scroll with the sound off. Put your words on the picture, timed and animated, and keep them clear of the app buttons.',
    action: 'Open the caption tool',
    stepsTitle: 'How to add captions',
    steps: [
      ['Add your video', 'Open it in the editor.'],
      ['Write or import', 'Add a caption at the playhead and type, or load an SRT or WebVTT file.'],
      ['Pick a style', 'Word pop, highlight, bar, outline or typewriter. Set size and height.'],
      ['Export', 'The captions are drawn into the video. You can also download them as SRT or VTT.'],
    ],
    sections: [
      ['Safe zones for short video', 'TikTok, Reels and Shorts cover the bottom and the right edge with buttons and descriptions. Switch the guides on and keep the text inside them. The guides are approximate, since each app changes its layout.'],
      ['How word timing works', 'Each caption has a start and an end. ReelCut shares that time between the words by their length, which follows normal speech closely. Split a long caption into shorter ones for tighter sync.'],
    ],
    faq: [
      ['Are subtitles generated from speech?', 'No. There is no speech recognition; you write them or import a file.'],
      ['Do Polish characters work?', 'Yes, the caption font includes them.'],
      ['Can I export only the subtitle file?', 'Yes, as SRT or WebVTT.'],
    ],
  },
  gif: {
    name: 'Video to GIF',
    summary: 'Make a looping GIF from any part of a clip.',
    title: 'Video to GIF converter, in your browser',
    description: 'Turn part of a video into a GIF. Trim it, crop it, pick the width and frame rate and download. No upload, no watermark.',
    h1: 'Convert a video to GIF',
    lead: 'Keep the few seconds worth looping, choose how big the GIF should be, and download it.',
    action: 'Open GIF export',
    stepsTitle: 'How to make a GIF from a video',
    steps: [
      ['Add the video', 'Open it in the editor.'],
      ['Trim to the moment', 'A few seconds is ideal.'],
      ['Set width and frame rate', 'In Export, choose 240, 360 or 480 pixels and 10 or 15 frames a second.'],
      ['Download', 'The GIF loops forever and has no sound.'],
    ],
    sections: [
      ['Keeping the file small', 'GIF is an old format with 256 colours per frame, and its size grows fast. Shorter, narrower and fewer frames a second all help. For anything over a few seconds an MP4 is far smaller.'],
      ['Crop and caption first', 'Everything on the timeline goes into the GIF: the crop, the captions, the colour adjustments and the speed.'],
    ],
    faq: [
      ['How long can the GIF be?', 'Up to 30 seconds of the timeline.'],
      ['Does a GIF have sound?', 'No, the format cannot carry it.'],
      ['Is the file uploaded to convert it?', 'No. The conversion runs on your device.'],
    ],
  },
  merge: {
    name: 'Merge videos',
    summary: 'Join several clips into one file, with transitions.',
    title: 'Merge videos online with transitions, no upload',
    description: 'Join several video clips into one file in your browser. Reorder them, add crossfade, dip or slide, add music and export MP4.',
    h1: 'Merge videos into one',
    lead: 'Add your clips, drag them into order, choose how one gives way to the next and save a single file.',
    action: 'Open the editor to merge',
    stepsTitle: 'How to join video clips',
    steps: [
      ['Add all the clips', 'Drop several files at once.'],
      ['Put them in order', 'Drag pieces along the timeline, or on a phone use Move earlier and Move later.'],
      ['Choose transitions', 'Cut, crossfade, dip to black or slide, for each join.'],
      ['Export one file', 'Every clip is cropped into the same frame.'],
    ],
    sections: [
      ['Mixed shapes and sizes', 'The first clip sets the original shape, and the others are cropped to fill it, so there are no black bars jumping in and out. You can move each crop separately.'],
      ['One soundtrack', 'Add your own music under the whole edit, set its volume and fades, and use beat markers to snap cuts to the rhythm.'],
    ],
    faq: [
      ['How many clips can I join?', 'There is no fixed number. The limit is the memory of your device.'],
      ['Can the clips be different formats?', 'Yes, as long as your browser can play each of them.'],
      ['Are transitions applied to sound?', 'A crossfade fades the sound across; a dip fades it down and up.'],
    ],
  },
  compress: {
    name: 'Compress video',
    summary: 'Make a file smaller, or size it for Instagram and TikTok.',
    title: 'Compress video for Instagram and TikTok online',
    description: 'Shrink or resize a video for social platforms in your browser. Presets for TikTok, Reels and YouTube, or a target size in MB.',
    h1: 'Compress or resize a video',
    lead: 'Pick the platform for the right frame size, or name the megabytes the file has to fit in.',
    action: 'Open export settings',
    stepsTitle: 'How to make a video smaller',
    steps: [
      ['Add the video', 'You see its size and resolution.'],
      ['Pick a preset or resolution', 'TikTok and Reels, Instagram feed, square or YouTube.'],
      ['Set quality or a size limit', 'Choose small, balanced or high, or type the maximum in MB.'],
      ['Export and compare', 'The finished file shows its real size.'],
    ],
    sections: [
      ['What the size limit does', 'ReelCut works out the bitrate from the length of your edit. Encoders do not hit a target exactly, so leave a little room, and remember that a very small limit on a long video will look blocky.'],
      ['Trim before you compress', 'Every second you cut is data you do not pay for. Removing pauses often saves more than lowering quality.'],
    ],
    faq: [
      ['Which size should I use for Reels?', '1080 by 1920 at 30 frames a second is the usual choice.'],
      ['Can the output be larger than the source?', 'Yes, if you pick a higher resolution, but that adds no detail.'],
      ['Do I need an account?', 'No.'],
    ],
  },
  speed: {
    name: 'Change video speed',
    summary: 'Slow a moment down or speed through the dull part.',
    title: 'Change video speed online, slow or fast motion',
    description: 'Speed up or slow down a video or just one part of it, from 0.25x to 4x, with the voice pitch kept. Free, in your browser.',
    h1: 'Change the speed of a video',
    lead: 'Set a speed for each piece of the timeline: race through the setup, slow down the landing.',
    action: 'Open the speed control',
    stepsTitle: 'How to speed up or slow down a video',
    steps: [
      ['Add your video', 'Open it in the editor.'],
      ['Split around the moment', 'Press S where it starts and where it ends.'],
      ['Pick a speed', 'Select the piece and choose between 0.25x and 4x.'],
      ['Export', 'The new length is shown before you save.'],
    ],
    sections: [
      ['Voices stay natural', 'In the export the sound is stretched or squeezed in time without raising or lowering its pitch. At extreme speeds some roughness is normal.'],
      ['Slow motion needs frames', 'Slowing footage shot at 30 frames a second repeats pictures. For smooth slow motion record at 60 or more.'],
    ],
    faq: [
      ['Can only part of the video be faster?', 'Yes. Speed belongs to a piece, so split first.'],
      ['Does the music change speed too?', 'No. Your music track plays at normal speed.'],
      ['Is it free?', 'Yes.'],
    ],
  },
};

const pl: Record<JobId, Job> = {
  crop: {
    name: 'Przytnij film do 9:16',
    summary: 'Zrób pion z szerokiego nagrania bez spłaszczania obrazu.',
    title: 'Przytnij wideo do 9:16 online, bez wysyłania',
    description: 'Wykadruj poziomy film do pionu 9:16 pod TikToka, Reels i Shorts. Przeciągaj i przybliżaj kadr, dodaj klatki kluczowe.',
    h1: 'Przytnij wideo do 9:16',
    lead: 'Nałóż pionowy kadr na szerokie nagranie, przeciągnij go na bohatera i zapisz plik, który wypełni ekran telefonu.',
    action: 'Otwórz kadrowanie',
    stepsTitle: 'Jak przyciąć film pod ekran telefonu',
    steps: [
      ['Dodaj film', 'Upuść plik na edytor. Otworzy się prosto z dysku.'],
      ['Wybierz 9:16', 'Wskaż pionowy format. Są też 4:5, kwadrat i 16:9.'],
      ['Ustaw kadr', 'Przeciągaj po podglądzie, a suwakiem przybliżenia podejdź bliżej.'],
      ['Zapisz plik', 'Wyeksportuj MP4 o szerokości 720 lub 1080 pikseli.'],
    ],
    sections: [
      ['Kadr, który podąża za ruchem', 'Nieruchomy kadr gubi to, co z niego wyjdzie. Przesuń głowicę, przeciągnij kadr i dodaj klatkę kluczową; zrób to samo dalej, a kadr płynnie przejedzie między nimi. Klatki należą do fragmentu nagrania, więc po przycięciu zostają na właściwym obrazie.'],
      ['Nic nie jest rozciągane', 'Kadrowanie bierze mniejszy prostokąt z obrazu, więc twarze zachowują proporcje. Mocne przybliżenie zmiękczy obraz, bo zostaje mniej pikseli: z poziomego 1080p kadr 9:16 ma około 608 pikseli szerokości.'],
    ],
    faq: [
      ['Czy mogę zachować cały obraz?', 'Wybierz oryginalny format. ReelCut przycina obraz tak, by wypełnił kadr, i nie dodaje pasów ani rozmytego tła.'],
      ['Czy muszę wysłać film?', 'Nie. Kadrowanie dzieje się na Twoim urządzeniu.'],
      ['Czy dźwięk zostaje?', 'Tak. Kadrowanie zmienia tylko obraz.'],
    ],
  },
  trim: {
    name: 'Przytnij film',
    summary: 'Utnij początek i koniec albo wytnij środek.',
    title: 'Przytnij film online, bez znaku wodnego',
    description: 'Utnij początek, koniec albo środek filmu w przeglądarce. Uchwyty, dzielenie, przyciąganie i cofanie na osi z dźwiękiem.',
    h1: 'Przytnij film online',
    lead: 'Obraz i dźwięk widzisz na jednej osi. Przeciągnij krawędzie tam, gdzie zaczyna się dobre, i zapisz tylko to.',
    action: 'Otwórz przycinanie',
    stepsTitle: 'Jak przyciąć film',
    steps: [
      ['Dodaj film', 'Na osi pojawią się miniatury i wykres dźwięku.'],
      ['Przeciągnij uchwyty', 'Ciągnij krawędź fragmentu. Przyciąga się do głowicy i innych cięć.'],
      ['Wytnij środek', 'Ustaw głowicę na początku pomyłki i naciśnij S, to samo na końcu, potem usuń fragment.'],
      ['Wyeksportuj', 'Zapisz MP4 tylko z tym, co zostało.'],
    ],
    sections: [
      ['Dokładnie co do słowa', 'Po przybliżeniu osi strzałki przesuwają o jedną klatkę. Wykres dźwięku pokazuje koniec zdania, więc tniesz na oddechu, a nie w pół słowa.'],
      ['Nic nie przepada', 'Przycięcie zmienia tylko dwie liczby. Rozciągnij krawędź z powrotem albo cofnij skrótem Ctrl lub Command i Z.'],
    ],
    faq: [
      ['Czy eksport koduje film od nowa?', 'Tak. Zachowane klatki są rysowane i kodowane ponownie, dzięki czemu można ciąć co do klatki, kadrować i dodawać napisy.'],
      ['Czy można wyłączyć fragment bez usuwania?', 'Tak. Wyłączony fragment zostaje na osi, zakreskowany, i nie trafia do pliku.'],
      ['Czy jest znak wodny?', 'Nie.'],
    ],
  },
  silence: {
    name: 'Usuń ciszę z filmu',
    summary: 'Wytnij pauzy z nagrania z mówieniem za jednym razem.',
    title: 'Usuń ciszę z filmu online, automatycznie',
    description: 'Automatycznie wytnij pauzy z filmu. Ustaw próg i margines, zobacz co zniknie i wyeksportuj. Działa w przeglądarce.',
    h1: 'Usuń ciszę z filmu',
    lead: 'Nagrania z mówieniem są pełne pauz. ReelCut je znajduje, zaznacza na czerwono na osi i wycina, gdy się zgodzisz.',
    action: 'Otwórz usuwanie ciszy',
    stepsTitle: 'Jak automatycznie wyciąć pauzy',
    steps: [
      ['Dodaj nagranie', 'Wykres dźwięku liczy się na Twoim urządzeniu.'],
      ['Określ, co jest ciszą', 'Wybierz próg głośności i minimalną długość pauzy.'],
      ['Sprawdź podgląd', 'Czerwone pola na osi to fragmenty do usunięcia, razem z zyskanym czasem.'],
      ['Wytnij i popraw', 'Zastosuj, a potem przeciągnij zbyt ciasną krawędź albo cofnij.'],
    ],
    sections: [
      ['Margines chroni słowa', 'Mowa narasta i wygasa. Margines zostawia krótki oddech po obu stronach pauzy, więc początki i końce zdań nie są obcięte.'],
      ['Kiedy działa słabiej', 'To wykrywanie głośności, nie rozpoznawanie mowy. Muzyka lub ruch uliczny w tle potrafią ukryć pauzy; podnieś próg albo wytnij te miejsca ręcznie.'],
    ],
    faq: [
      ['Czy napisy się przesuną?', 'Tak. Napisy na osi przesuwają się razem z obrazem, a te z usuniętych pauz znikają.'],
      ['Czy można to cofnąć?', 'Tak, jednym krokiem.'],
      ['Jaki próg wybrać?', 'Zacznij od -38 dB. W głośnym pokoju spróbuj -30 dB, a przy cichym nagraniu studyjnym -45 dB.'],
    ],
  },
  subtitles: {
    name: 'Dodaj napisy do filmu',
    summary: 'Wtop w obraz animowane napisy z czasami.',
    title: 'Dodaj napisy do filmu online, za darmo',
    description: 'Dodaj napisy w przeglądarce. Wpisz je lub wczytaj SRT/VTT, wybierz animację słowo po słowie, sprawdź strefy i zapisz MP4.',
    h1: 'Dodaj napisy do filmu',
    lead: 'Większość ogląda bez dźwięku. Połóż słowa na obrazie, w odpowiednim czasie i z animacją, z dala od przycisków aplikacji.',
    action: 'Otwórz napisy',
    stepsTitle: 'Jak dodać napisy',
    steps: [
      ['Dodaj film', 'Otwórz go w edytorze.'],
      ['Wpisz lub wczytaj', 'Dodaj napis w miejscu głowicy albo wczytaj plik SRT lub WebVTT.'],
      ['Wybierz styl', 'Słowo po słowie, wyróżnienie, pasek, obrys lub maszyna do pisania.'],
      ['Wyeksportuj', 'Napisy zostają wtopione w obraz. Możesz też pobrać SRT lub VTT.'],
    ],
    sections: [
      ['Bezpieczne strefy', 'TikTok, Reels i Shorts zasłaniają dół i prawą krawędź przyciskami i opisem. Włącz linie pomocnicze i trzymaj tekst w środku. Strefy są przybliżone, bo aplikacje zmieniają układ.'],
      ['Skąd czasy słów', 'Każdy napis ma początek i koniec. ReelCut dzieli ten czas między słowa według ich długości, co dobrze oddaje zwykłą mowę. Długie zdania podziel na krótsze, a synchronizacja będzie ciaśniejsza.'],
    ],
    faq: [
      ['Czy napisy powstają z mowy?', 'Nie. Nie ma rozpoznawania mowy; wpisujesz je lub wczytujesz z pliku.'],
      ['Czy działają polskie znaki?', 'Tak, czcionka napisów je ma.'],
      ['Czy mogę pobrać sam plik z napisami?', 'Tak, jako SRT lub WebVTT.'],
    ],
  },
  gif: {
    name: 'Wideo na GIF',
    summary: 'Zrób zapętlony GIF z dowolnego fragmentu.',
    title: 'Wideo na GIF: konwerter w przeglądarce',
    description: 'Zamień fragment filmu w GIF. Przytnij, wykadruj, wybierz szerokość i liczbę klatek i pobierz. Bez wysyłania i znaku wodnego.',
    h1: 'Zamień wideo na GIF',
    lead: 'Zostaw kilka sekund wartych zapętlenia, wybierz rozmiar i pobierz GIF.',
    action: 'Otwórz eksport GIF',
    stepsTitle: 'Jak zrobić GIF z filmu',
    steps: [
      ['Dodaj film', 'Otwórz go w edytorze.'],
      ['Przytnij do chwili', 'Najlepiej kilka sekund.'],
      ['Ustaw szerokość i klatki', 'W eksporcie wybierz 240, 360 lub 480 pikseli oraz 10 lub 15 klatek na sekundę.'],
      ['Pobierz', 'GIF zapętla się i nie ma dźwięku.'],
    ],
    sections: [
      ['Jak utrzymać mały plik', 'GIF to stary format z 256 kolorami na klatkę, a jego rozmiar szybko rośnie. Pomaga krótszy czas, mniejsza szerokość i mniej klatek. Dla dłuższych fragmentów MP4 jest dużo mniejszy.'],
      ['Najpierw kadr i napisy', 'Do GIF-a trafia wszystko z osi czasu: kadr, napisy, korekty koloru i prędkość.'],
    ],
    faq: [
      ['Jak długi może być GIF?', 'Do 30 sekund osi czasu.'],
      ['Czy GIF ma dźwięk?', 'Nie, ten format go nie przenosi.'],
      ['Czy plik jest wysyłany do konwersji?', 'Nie. Konwersja działa na Twoim urządzeniu.'],
    ],
  },
  merge: {
    name: 'Połącz filmy',
    summary: 'Złóż kilka klipów w jeden plik, z przejściami.',
    title: 'Połącz filmy online z przejściami',
    description: 'Połącz kilka klipów w jeden plik w przeglądarce. Ułóż kolejność, dodaj przenikanie, ściemnienie lub przesunięcie i muzykę.',
    h1: 'Połącz filmy w jeden',
    lead: 'Dodaj klipy, ułóż je w kolejności, wybierz sposób przejścia i zapisz jeden plik.',
    action: 'Otwórz łączenie filmów',
    stepsTitle: 'Jak połączyć klipy',
    steps: [
      ['Dodaj wszystkie klipy', 'Możesz upuścić kilka plików naraz.'],
      ['Ułóż kolejność', 'Przeciągaj fragmenty po osi czasu, a na telefonie użyj przycisków Wcześniej i Później.'],
      ['Wybierz przejścia', 'Cięcie, przenikanie, ściemnienie lub przesunięcie, osobno dla każdego łączenia.'],
      ['Wyeksportuj jeden plik', 'Każdy klip jest kadrowany do tego samego formatu.'],
    ],
    sections: [
      ['Różne proporcje i rozmiary', 'Pierwszy klip ustala format oryginału, a pozostałe są przycinane tak, by go wypełnić, więc nie skaczą czarne pasy. Każdy kadr można przesunąć osobno.'],
      ['Jedna ścieżka muzyczna', 'Dodaj własną muzykę pod całość, ustaw głośność i wyciszenia, a znaczniki rytmu pomogą dociąć ujęcia do taktu.'],
    ],
    faq: [
      ['Ile klipów można połączyć?', 'Nie ma sztywnej liczby. Ogranicza Cię pamięć urządzenia.'],
      ['Czy klipy mogą mieć różne formaty?', 'Tak, o ile przeglądarka potrafi odtworzyć każdy z nich.'],
      ['Czy przejścia działają na dźwięk?', 'Przenikanie miesza dźwięk, a ściemnienie go wycisza i przywraca.'],
    ],
  },
  compress: {
    name: 'Zmniejsz film',
    summary: 'Odchudź plik albo dopasuj go do Instagrama i TikToka.',
    title: 'Zmniejsz film pod Instagram i TikTok online',
    description: 'Zmniejsz lub przeskaluj film pod media społecznościowe. Gotowe ustawienia dla TikToka, Reels i YouTube albo limit w MB.',
    h1: 'Zmniejsz lub przeskaluj film',
    lead: 'Wybierz platformę, by dostać właściwy rozmiar kadru, albo podaj, w ilu megabajtach ma się zmieścić plik.',
    action: 'Otwórz ustawienia eksportu',
    stepsTitle: 'Jak zmniejszyć film',
    steps: [
      ['Dodaj film', 'Zobaczysz jego rozmiar i rozdzielczość.'],
      ['Wybierz ustawienie', 'TikTok i Reels, post na Instagramie, kwadrat lub YouTube.'],
      ['Ustaw jakość lub limit', 'Mała, wyważona, wysoka albo maksymalny rozmiar w MB.'],
      ['Eksportuj i porównaj', 'Gotowy plik pokazuje prawdziwy rozmiar.'],
    ],
    sections: [
      ['Jak działa limit rozmiaru', 'ReelCut wylicza przepływność z długości montażu. Kodery nie trafiają co do bajta, więc zostaw zapas, a przy długim filmie i małym limicie spodziewaj się słabszego obrazu.'],
      ['Najpierw przytnij', 'Każda wycięta sekunda to mniej danych. Usunięcie pauz często daje więcej niż obniżenie jakości.'],
    ],
    faq: [
      ['Jaki rozmiar wybrać dla Reels?', 'Zwykle 1080 na 1920 przy 30 klatkach na sekundę.'],
      ['Czy wynik może być większy od źródła?', 'Tak, przy wyższej rozdzielczości, ale nie doda to szczegółów.'],
      ['Czy potrzebne jest konto?', 'Nie.'],
    ],
  },
  speed: {
    name: 'Zmień prędkość filmu',
    summary: 'Zwolnij ważną chwilę albo przeleć przez nudną.',
    title: 'Zmień prędkość filmu online, zwolnij lub przyspiesz',
    description: 'Przyspiesz lub zwolnij film albo jego fragment od 0,25x do 4x, z zachowaniem wysokości głosu. Za darmo w przeglądarce.',
    h1: 'Zmień prędkość filmu',
    lead: 'Każdy fragment osi ma własną prędkość: przeleć przez przygotowania i zwolnij lądowanie.',
    action: 'Otwórz zmianę prędkości',
    stepsTitle: 'Jak przyspieszyć lub zwolnić film',
    steps: [
      ['Dodaj film', 'Otwórz go w edytorze.'],
      ['Podziel wokół chwili', 'Naciśnij S na jej początku i końcu.'],
      ['Wybierz prędkość', 'Zaznacz fragment i ustaw od 0,25x do 4x.'],
      ['Wyeksportuj', 'Nową długość widać przed zapisem.'],
    ],
    sections: [
      ['Głos brzmi naturalnie', 'W eksporcie dźwięk jest rozciągany lub ściskany w czasie bez zmiany wysokości. Przy skrajnych prędkościach pojawia się lekka chropowatość.'],
      ['Zwolnione tempo wymaga klatek', 'Zwalniając nagranie 30 klatek na sekundę, powtarzasz obrazy. Dla płynnego efektu nagrywaj w 60 lub więcej.'],
    ],
    faq: [
      ['Czy można przyspieszyć tylko fragment?', 'Tak. Prędkość należy do fragmentu, więc najpierw go wydziel.'],
      ['Czy muzyka też przyspiesza?', 'Nie. Twoja ścieżka muzyczna gra normalnie.'],
      ['Czy to darmowe?', 'Tak.'],
    ],
  },
};

export const JOBS: Record<Locale, Record<JobId, Job>> = { en, pl };

# Bandicroc Projector

**English** · [Polski](#bandicroc-projector-po-polsku)

A Windows 10 and Windows 11 desktop app that shows any folder of PDFs and images (PNG, JPG) as clear categories and opens them in a built-in viewer, made mainly for finding and reading class materials faster than in Windows Explorer and the browser.

The app is still being built. This README describes what works today. Everything else is marked as planned.

## Features

- Pick your class materials folder once, with a folder picker or by dragging it onto the window. The app remembers it.
- Home screen shows each subfolder as a category tile with its number of PDF, PNG and JPG files.
- Category screen lists the files in a list or a grid. Folders inside a category show as their own sections.
- Only `.pdf`, `.png`, `.jpg` and `.jpeg` files are shown. Other files and empty folders are hidden.
- The file lists update by themselves when you add, remove or rename files in the folder.
- If the folder is moved or deleted, the app says so and lets you pick it again.
- Any file opens in two clicks from Home: category tile, then file.
- Image viewer for PNG and JPG: opens fitted to the window, zoom from 25% to 400%, drag to move, Fit and 100% buttons.
- PDF viewer: draws pages only when they are near the screen, so long PDFs open fast. Zoom from 25% to 400%, selectable and copyable text, page number box to jump to a page.
- Page thumbnails sidebar in the PDF viewer. You can show or hide it, and the app remembers your choice.
- Damaged, missing or password-protected files show a message instead of a blank screen.
- Test mode (started): a floating toolbar with a pen in 5 colours and 3 sizes. Strokes stay on the same spot at every zoom level. Hold Space to move the page while the pen is active.
- Follows the Windows light or dark app mode, also while the app is running.

### Planned features

These are in the plan but not built yet:

- Highlighter, text boxes, eraser, and undo/redo in test mode.
- Saving an annotated copy into a "My notes" folder, with a "has notes" marker in the file list.
- Calendar with daily lessons that you can mark as done.
- A goal with a target date, days left, lessons done and a progress bar.
- Settings for interface size and keyboard shortcuts.
- Appearance settings with extra themes, colours and fonts.
- A Windows installer with a Start-menu entry.

## Requirements

- Windows 10 or Windows 11.
- [Node.js](https://nodejs.org/) 22.13 or newer. The app is tested with Node.js 24.22.0 and npm 11.19.1.
- [Git](https://git-scm.com/) to download the code.
- About 600 MB of free disk space for the dependencies and Electron.
- An internet connection for the first install. After that the app works offline.

`npm install` downloads these for you (versions from `package.json`):

| Package | Version | Used for |
|---|---|---|
| electron | ^45.2.1 | Desktop app shell |
| electron-vite | ^6.0.0 | Build and dev server |
| vite | ^8.3.5 | Bundler |
| react, react-dom | ^19.3.1 | User interface |
| typescript | ^7.0.2 | Type checking |
| pdfjs-dist | 6.4.299 | PDF viewer |
| vitest | ^5.0.5 | Tests |

## Installation

There is no installer yet. You build and start the app from the source code.

### Recommended route

1. Open PowerShell (on Windows 11 you can also use Windows Terminal).

2. Install Node.js 24 and Git with winget:

```powershell
winget install --id OpenJS.NodeJS.LTS --exact --version 24.22.0
```

```powershell
winget install --id Git.Git --exact
```

3. Close PowerShell and open it again, so it finds `node`, `npm` and `git`.

4. Download the code and install the dependencies. This also downloads Electron.

```powershell
git clone https://github.com/fifilafufu/bandicroc.projector.git
```

```powershell
cd bandicroc.projector
```

```powershell
npm install
```

5. Build the app and put a "Bandicroc Projector" shortcut on your desktop:

```powershell
npm run build
```

```powershell
npm run shortcut
```

6. Double-click **Bandicroc Projector** on your desktop to start the app.

The shortcut starts the app from the project folder, so keep that folder where it is. After you download a newer version of the code, run `npm install` and `npm run build` again.

### Differences between Windows 10 and Windows 11

- **winget:** Windows 11 includes it. On Windows 10, if `winget` is not found, install "App Installer" from the Microsoft Store, or download the Node.js 24 installer from [nodejs.org](https://nodejs.org/) and Git from [git-scm.com](https://git-scm.com/).
- **Terminal:** Windows 11 opens Windows Terminal by default. On Windows 10, use Windows PowerShell from the Start menu. The commands are the same.

### If PowerShell blocks npm

If PowerShell says that running scripts is disabled, use Command Prompt (`cmd`) for the npm commands instead. They work the same there.

### Other ways to run it

Start the app in development mode. It reloads when you change the code:

```powershell
npm run dev
```

Start the last build without making a shortcut:

```powershell
npm run preview
```

Run the tests:

```powershell
npm test
```

## Usage

### First run: pick your materials folder

The first time you start the app, it asks for your main class materials folder. Click **Choose folder** to open the folder picker, or drag the folder onto the window. If you drop a single file instead of a folder, the app tells you and waits.

The app remembers the folder. You can change it later with **Change folder** on the Home screen or in **Settings** (gear icon, top right).

### Browse categories

Each subfolder of your main folder is a category tile on the Home screen. The number on a tile counts all PDF, PNG and JPG files in it, also those in folders inside it.

Click a tile to see its files. Use the list and grid buttons to switch views; the app remembers your choice. Files directly in the category come first, then one section per folder inside it.

### Open a file

Click a file to open it in the viewer. Press **Esc** or click the back button to return to the list at the same scroll position.

- **Images:** the image opens fitted to the window. Scroll the mouse wheel to zoom at the mouse, drag to move around, double-click to zoom in or back to fit.
- **PDFs:** the mouse wheel scrolls. Hold **Ctrl** and scroll to zoom. Type a page number in the toolbar and press Enter to jump there. Click the sidebar button to show or hide page thumbnails, and click a thumbnail to go to that page. You can select text and copy it with **Ctrl+C**.

The toolbar at the bottom fades after a moment without mouse movement and comes back when you move the mouse.

### Test mode

Click the pencil button at the left of the viewer toolbar to start test mode. A second toolbar appears at the top of the document.

- **Pen:** draw on the page. Pick one of 5 colours and one of 3 sizes.
- **Scroll and select:** stop drawing so you can scroll, move the image or select PDF text. Your strokes stay visible.
- **Hold Space** while the pen is active to move the page instead of drawing. Let go of Space to draw again.
- Click the **X** on the top toolbar, or the pencil button again, to leave test mode.

Planned: highlighter, text boxes, eraser, undo/redo and saving a copy to "My notes". Right now your strokes are not saved. They are gone when you go back to the file list.

### Calendar and goal

Planned. Not built yet.

## Keyboard shortcuts

| Key | Where | Action |
|---|---|---|
| Esc | Category screen, viewer | Go back |
| Alt+Left | Category screen, viewer | Go back |
| Esc | Settings dialog | Close the dialog |
| + or = | Viewer | Zoom in |
| - | Viewer | Zoom out |
| 0 | Viewer | Fit to window |
| 1 | Viewer | Actual size (100%) |
| Arrow keys | Image viewer | Move the image |
| Mouse wheel | Image viewer | Zoom at the mouse |
| Shift+mouse wheel | Image viewer | Move the image sideways |
| Ctrl+mouse wheel | PDF viewer | Zoom at the mouse |
| Enter | PDF page number box | Jump to the typed page |
| Ctrl+C | PDF viewer | Copy selected text |
| Space (hold) | Test mode | Move the page instead of drawing |

Editable shortcuts are planned.

## Where data is stored

- **Settings:** `%APPDATA%\BandicrocProjector\settings.json`. It holds the main folder path, list or grid view, and whether the PDF thumbnails sidebar is shown. If you delete this file, the app starts again with the first-run screen.
- **"My notes" folder (planned):** annotated copies will be saved in a `My notes` folder next to your main folder, not inside it, with the same category structure.
- **Annotation index (planned):** `%APPDATA%\BandicrocProjector\notes-index.json`, listing each original file, its copy and the last edit date.
- **Lessons and goal (planned):** `%APPDATA%\BandicrocProjector\lessons.json` and `%APPDATA%\BandicrocProjector\goal.json`.

The app never changes, moves or deletes your original files. It only reads PDF, PNG and JPG files inside your main folder, and refuses any other file.

## Project structure

```
bandicroc.projector/
  electron/                 Main process (Node.js side of the app)
    main.ts                 Window, read-only file access, messages from the UI
    preload.ts              Safe bridge that gives the UI a small set of functions
    files.ts                Lists categories and PDF/PNG/JPG files in the main folder
    watch.ts                Watches the main folder for changes
    store.ts                Reads and writes settings.json safely
  shared/                   Types used by both the main process and the UI
    api.ts                  The functions the UI can call
    types.ts                Settings, categories and file entries
  src/                      User interface (React)
    index.html              Page the app window loads
    main.tsx                Starts the React app
    app/                    Screen switching and folder refresh
    screens/                First run, Home, Category and Viewer screens
    viewer/                 Image viewer, PDF viewer, thumbnails, zoom maths
    annotate/               Test mode: toolbar, pen, marks
    components/             Top bar, dialog and icons
    dialogs/                Settings dialog
    styles/                 Base and component styles
    theme/                  Colour tokens for light and dark
  tests/                    Unit tests (Vitest)
  scripts/
    make-shortcut.mjs       Creates the desktop shortcut
  electron.vite.config.ts   Build settings, bundles pdf.js fonts for offline use
  package.json              Scripts and dependencies
  SPEC.md                   What the app is for and what it does
  VISUALS.md                Visual design rules
  PLAN.md                   Build steps and their status
  LICENSE                   Apache License 2.0
  NOTICE                    Copyright and attribution
```

## Limitations

The app does not and will not:

- Edit or overwrite your original files.
- Open file types other than PDF, PNG and JPG (`.jpg` and `.jpeg`).
- Download materials from your school website. You add files to the folder yourself.
- Sync to the cloud, use accounts or share files.
- Run on mobile, Mac or Linux.
- Recognise text in scanned files (no OCR).
- Send reminders or notifications.

## Reporting bugs

Open an issue at [github.com/fifilafufu/bandicroc.projector/issues](https://github.com/fifilafufu/bandicroc.projector/issues). Include:

- Your Windows version (10 or 11).
- What you did, what you expected, and what happened instead.
- The type of file involved (PDF, PNG or JPG), if any.

## License

Licensed under the Apache License 2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).

---

# Bandicroc Projector (po polsku)

[English](#bandicroc-projector) · **Polski**

Aplikacja na Windows 10 i Windows 11, która pokazuje dowolny folder z plikami PDF i obrazami (PNG, JPG) jako przejrzyste kategorie i otwiera je we wbudowanej przeglądarce. Powstała głównie po to, żeby szybciej niż w Eksploratorze Windows i w przeglądarce znajdować i czytać materiały do zajęć.

Aplikacja jest wciąż budowana. Ten README opisuje to, co działa dziś. Wszystko inne jest oznaczone jako planowane.

## Funkcje

- Wybierasz folder z materiałami raz, w oknie wyboru folderu albo przeciągając go na okno. Aplikacja go zapamiętuje.
- Strona główna pokazuje każdy podfolder jako kafelek kategorii z liczbą plików PDF, PNG i JPG.
- Ekran kategorii pokazuje pliki jako listę albo siatkę. Foldery wewnątrz kategorii są osobnymi sekcjami.
- Widać tylko pliki `.pdf`, `.png`, `.jpg` i `.jpeg`. Inne pliki i puste foldery są ukryte.
- Listy plików same się odświeżają, gdy dodajesz, usuwasz albo zmieniasz nazwy plików w folderze.
- Jeśli folder zostanie przeniesiony albo usunięty, aplikacja o tym mówi i pozwala wybrać go ponownie.
- Każdy plik otwiera się w dwóch kliknięciach ze strony głównej: kafelek kategorii, potem plik.
- Przeglądarka obrazów PNG i JPG: otwiera dopasowane do okna, powiększenie od 25% do 400%, przeciąganie, przyciski Dopasuj i 100%.
- Przeglądarka PDF: rysuje strony dopiero, gdy są blisko ekranu, więc długie PDF-y otwierają się szybko. Powiększenie od 25% do 400%, tekst można zaznaczać i kopiować, pole numeru strony do przechodzenia na stronę.
- Pasek miniatur stron w przeglądarce PDF. Można go pokazać albo ukryć, a aplikacja pamięta wybór.
- Uszkodzone, brakujące albo chronione hasłem pliki pokazują komunikat zamiast pustego ekranu.
- Tryb testowy (rozpoczęty): pływający pasek z piórem w 5 kolorach i 3 rozmiarach. Kreski zostają w tym samym miejscu przy każdym powiększeniu. Przytrzymaj Spację, żeby przesuwać stronę, gdy pióro jest aktywne.
- Dopasowuje się do jasnego lub ciemnego trybu aplikacji w Windows, także w trakcie działania.

### Planowane funkcje

Są w planie, ale jeszcze nie zbudowane:

- Zakreślacz, pola tekstowe, gumka oraz cofnij/ponów w trybie testowym.
- Zapisywanie kopii z notatkami w folderze „My notes”, ze znacznikiem „ma notatki” na liście plików.
- Kalendarz z codziennymi lekcjami, które można oznaczać jako zrobione.
- Cel z datą docelową, pozostałymi dniami, ukończonymi lekcjami i paskiem postępu.
- Ustawienia rozmiaru interfejsu i skrótów klawiszowych.
- Ustawienia wyglądu z dodatkowymi motywami, kolorami i czcionkami.
- Instalator Windows z wpisem w menu Start.

## Wymagania

- Windows 10 lub Windows 11.
- [Node.js](https://nodejs.org/) 22.13 lub nowszy. Aplikacja jest testowana na Node.js 24.22.0 i npm 11.19.1.
- [Git](https://git-scm.com/) do pobrania kodu.
- Około 600 MB wolnego miejsca na zależności i Electron.
- Połączenie z internetem przy pierwszej instalacji. Potem aplikacja działa offline.

`npm install` pobiera za ciebie te pakiety (wersje z `package.json`):

| Pakiet | Wersja | Do czego |
|---|---|---|
| electron | ^45.2.1 | Powłoka aplikacji desktopowej |
| electron-vite | ^6.0.0 | Budowanie i serwer deweloperski |
| vite | ^8.3.5 | Bundler |
| react, react-dom | ^19.3.1 | Interfejs użytkownika |
| typescript | ^7.0.2 | Sprawdzanie typów |
| pdfjs-dist | 6.4.299 | Przeglądarka PDF |
| vitest | ^5.0.5 | Testy |

## Instalacja

Nie ma jeszcze instalatora. Aplikację budujesz i uruchamiasz z kodu źródłowego.

### Zalecany sposób

1. Otwórz PowerShell (w Windows 11 możesz też użyć Terminala Windows).

2. Zainstaluj Node.js 24 i Git przez winget:

```powershell
winget install --id OpenJS.NodeJS.LTS --exact --version 24.22.0
```

```powershell
winget install --id Git.Git --exact
```

3. Zamknij PowerShell i otwórz go ponownie, żeby znalazł `node`, `npm` i `git`.

4. Pobierz kod i zainstaluj zależności. To pobiera też Electron.

```powershell
git clone https://github.com/fifilafufu/bandicroc.projector.git
```

```powershell
cd bandicroc.projector
```

```powershell
npm install
```

5. Zbuduj aplikację i dodaj skrót „Bandicroc Projector” na pulpicie:

```powershell
npm run build
```

```powershell
npm run shortcut
```

6. Kliknij dwukrotnie **Bandicroc Projector** na pulpicie, żeby uruchomić aplikację.

Skrót uruchamia aplikację z folderu projektu, więc nie przenoś tego folderu. Po pobraniu nowszej wersji kodu uruchom ponownie `npm install` i `npm run build`.

### Różnice między Windows 10 a Windows 11

- **winget:** Windows 11 ma go wbudowanego. Jeśli w Windows 10 `winget` nie zostanie znaleziony, zainstaluj „Instalator aplikacji” (App Installer) ze Sklepu Microsoft albo pobierz instalator Node.js 24 z [nodejs.org](https://nodejs.org/) i Git z [git-scm.com](https://git-scm.com/).
- **Terminal:** Windows 11 domyślnie otwiera Terminal Windows. W Windows 10 użyj Windows PowerShell z menu Start. Polecenia są takie same.

### Jeśli PowerShell blokuje npm

Jeśli PowerShell mówi, że uruchamianie skryptów jest wyłączone, wpisuj polecenia npm w Wierszu polecenia (`cmd`). Działają tam tak samo.

### Inne sposoby uruchomienia

Uruchom aplikację w trybie deweloperskim. Odświeża się, gdy zmieniasz kod:

```powershell
npm run dev
```

Uruchom ostatnią zbudowaną wersję bez tworzenia skrótu:

```powershell
npm run preview
```

Uruchom testy:

```powershell
npm test
```

## Jak używać

### Pierwsze uruchomienie: wybierz folder z materiałami

Przy pierwszym uruchomieniu aplikacja prosi o główny folder z materiałami do zajęć. Kliknij **Choose folder**, żeby otworzyć okno wyboru folderu, albo przeciągnij folder na okno. Jeśli upuścisz pojedynczy plik zamiast folderu, aplikacja to powie i poczeka.

Aplikacja zapamiętuje folder. Możesz go później zmienić przyciskiem **Change folder** na stronie głównej albo w **Settings** (ikona zębatki w prawym górnym rogu).

### Przeglądanie kategorii

Każdy podfolder głównego folderu to kafelek kategorii na stronie głównej. Liczba na kafelku obejmuje wszystkie pliki PDF, PNG i JPG w nim, także te w folderach wewnątrz.

Kliknij kafelek, żeby zobaczyć jego pliki. Przyciskami listy i siatki zmieniasz widok; aplikacja pamięta wybór. Najpierw są pliki leżące bezpośrednio w kategorii, potem po jednej sekcji na każdy folder wewnątrz.

### Otwieranie pliku

Kliknij plik, żeby otworzyć go w przeglądarce. Naciśnij **Esc** albo kliknij przycisk wstecz, żeby wrócić do listy w tym samym miejscu przewinięcia.

- **Obrazy:** obraz otwiera się dopasowany do okna. Kręć kółkiem myszy, żeby powiększać w miejscu kursora, przeciągaj, żeby się przesuwać, kliknij dwukrotnie, żeby powiększyć albo wrócić do dopasowania.
- **PDF-y:** kółko myszy przewija. Przytrzymaj **Ctrl** i kręć kółkiem, żeby powiększać. Wpisz numer strony na pasku i naciśnij Enter, żeby na nią przejść. Kliknij przycisk paska bocznego, żeby pokazać albo ukryć miniatury stron, i kliknij miniaturę, żeby przejść do tej strony. Tekst możesz zaznaczyć i skopiować przez **Ctrl+C**.

Pasek narzędzi na dole znika po chwili bez ruchu myszy i wraca, gdy ją poruszysz.

### Tryb testowy

Kliknij przycisk ołówka po lewej stronie paska przeglądarki, żeby włączyć tryb testowy. Na górze dokumentu pojawia się drugi pasek.

- **Pióro:** rysuj na stronie. Wybierz jeden z 5 kolorów i jeden z 3 rozmiarów.
- **Przewijanie i zaznaczanie:** przestań rysować, żeby przewijać, przesuwać obraz albo zaznaczać tekst w PDF. Twoje kreski zostają widoczne.
- **Przytrzymaj Spację**, gdy pióro jest aktywne, żeby przesuwać stronę zamiast rysować. Puść Spację, żeby znowu rysować.
- Kliknij **X** na górnym pasku albo ponownie przycisk ołówka, żeby wyjść z trybu testowego.

Planowane: zakreślacz, pola tekstowe, gumka, cofnij/ponów i zapisywanie kopii w „My notes”. Na razie kreski nie są zapisywane. Znikają po powrocie do listy plików.

### Kalendarz i cel

Planowane. Jeszcze nie zbudowane.

## Skróty klawiszowe

| Klawisz | Gdzie | Działanie |
|---|---|---|
| Esc | Ekran kategorii, przeglądarka | Wstecz |
| Alt+Strzałka w lewo | Ekran kategorii, przeglądarka | Wstecz |
| Esc | Okno ustawień | Zamknij okno |
| + lub = | Przeglądarka | Powiększ |
| - | Przeglądarka | Pomniejsz |
| 0 | Przeglądarka | Dopasuj do okna |
| 1 | Przeglądarka | Rzeczywisty rozmiar (100%) |
| Strzałki | Przeglądarka obrazów | Przesuń obraz |
| Kółko myszy | Przeglądarka obrazów | Powiększ w miejscu kursora |
| Shift+kółko myszy | Przeglądarka obrazów | Przesuń obraz w bok |
| Ctrl+kółko myszy | Przeglądarka PDF | Powiększ w miejscu kursora |
| Enter | Pole numeru strony PDF | Przejdź do wpisanej strony |
| Ctrl+C | Przeglądarka PDF | Kopiuj zaznaczony tekst |
| Spacja (przytrzymana) | Tryb testowy | Przesuwaj stronę zamiast rysować |

Edytowalne skróty są planowane.

## Gdzie są zapisywane dane

- **Ustawienia:** `%APPDATA%\BandicrocProjector\settings.json`. Zawiera ścieżkę głównego folderu, widok listy lub siatki i to, czy pasek miniatur PDF jest pokazany. Jeśli usuniesz ten plik, aplikacja znowu zacznie od ekranu pierwszego uruchomienia.
- **Folder „My notes” (planowany):** kopie z notatkami będą zapisywane w folderze `My notes` obok głównego folderu, nie w nim, z tą samą strukturą kategorii.
- **Indeks adnotacji (planowany):** `%APPDATA%\BandicrocProjector\notes-index.json`, z listą oryginalnych plików, ich kopii i datą ostatniej edycji.
- **Lekcje i cel (planowane):** `%APPDATA%\BandicrocProjector\lessons.json` i `%APPDATA%\BandicrocProjector\goal.json`.

Aplikacja nigdy nie zmienia, nie przenosi ani nie usuwa twoich oryginalnych plików. Czyta tylko pliki PDF, PNG i JPG w głównym folderze i odmawia dostępu do innych plików.

## Struktura projektu

```
bandicroc.projector/
  electron/                 Proces główny (strona Node.js aplikacji)
    main.ts                 Okno, dostęp do plików tylko do odczytu, wiadomości z interfejsu
    preload.ts              Bezpieczny most, który daje interfejsowi mały zestaw funkcji
    files.ts                Wypisuje kategorie i pliki PDF/PNG/JPG z głównego folderu
    watch.ts                Obserwuje zmiany w głównym folderze
    store.ts                Bezpiecznie czyta i zapisuje settings.json
  shared/                   Typy używane przez proces główny i interfejs
    api.ts                  Funkcje, które interfejs może wywołać
    types.ts                Ustawienia, kategorie i wpisy plików
  src/                      Interfejs użytkownika (React)
    index.html              Strona ładowana przez okno aplikacji
    main.tsx                Uruchamia aplikację React
    app/                    Przełączanie ekranów i odświeżanie folderu
    screens/                Ekrany: pierwsze uruchomienie, strona główna, kategoria, przeglądarka
    viewer/                 Przeglądarka obrazów, przeglądarka PDF, miniatury, obliczenia powiększenia
    annotate/               Tryb testowy: pasek narzędzi, pióro, oznaczenia
    components/             Górny pasek, okno dialogowe i ikony
    dialogs/                Okno ustawień
    styles/                 Style podstawowe i komponentów
    theme/                  Tokeny kolorów dla trybu jasnego i ciemnego
  tests/                    Testy jednostkowe (Vitest)
  scripts/
    make-shortcut.mjs       Tworzy skrót na pulpicie
  electron.vite.config.ts   Ustawienia budowania, dołącza czcionki pdf.js do pracy offline
  package.json              Skrypty i zależności
  SPEC.md                   Do czego służy aplikacja i co robi
  VISUALS.md                Zasady wyglądu
  PLAN.md                   Kroki budowy i ich stan
  LICENSE                   Licencja Apache 2.0
  NOTICE                    Prawa autorskie i atrybucja
```

## Ograniczenia

Aplikacja nie robi i nie będzie robić:

- Edycji ani nadpisywania twoich oryginalnych plików.
- Otwierania typów plików innych niż PDF, PNG i JPG (`.jpg` i `.jpeg`).
- Pobierania materiałów ze strony szkoły. Pliki dodajesz do folderu sam.
- Synchronizacji z chmurą, kont ani udostępniania plików.
- Działania na telefonie, Macu ani Linuxie.
- Rozpoznawania tekstu w skanach (bez OCR).
- Przypomnień ani powiadomień.

## Zgłaszanie błędów

Załóż zgłoszenie (issue) na [github.com/fifilafufu/bandicroc.projector/issues](https://github.com/fifilafufu/bandicroc.projector/issues). Podaj:

- Wersję Windows (10 czy 11).
- Co zrobiłeś, czego się spodziewałeś i co się stało zamiast tego.
- Typ pliku, którego to dotyczy (PDF, PNG lub JPG), jeśli jakiś.

## Licencja

Na licencji Apache 2.0. Zobacz [LICENSE](LICENSE) i [NOTICE](NOTICE).

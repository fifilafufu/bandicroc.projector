# Bandicroc Projector: Living Spec

**English** · [Polski](#bandicroc-projector-żywa-specyfikacja)

Update this file whenever the project changes. Every bigger prompt starts from it. The English and Polish parts always say the same thing; change both together.

## 1. What and for whom
A Windows 10 and Windows 11 desktop app that shows any folder of PDFs and images (PNG, JPG) as clear categories, mainly my class materials folder, opens them in a built-in viewer with an annotation test mode, and tracks my daily lessons toward a goal.
The user is me, a student who downloads class materials as one folder with 4 subfolders and wants to find, read and work on them faster than in Windows Explorer and the browser.

## 2. Screens and data

Screens:
- First run: pick the main materials folder (folder picker or drag and drop)
- Home: subfolders as category tiles, stat pills (days left to goal, lessons done)
- Category: list/grid of the files in that subfolder, with a "has notes" marker on annotated files
- Viewer: PDF, PNG or JPG with zoom and scrolling; test mode toolbar (pen, text box, highlighter, eraser, colours, sizes, undo/redo, save)
- Calendar: daily lessons, click to mark done, goal date, days remaining, progress bar
- Settings: interface size, keyboard shortcuts, main folder location
- Appearance: themes and colours as described in VISUALS.md

Stored data:
- Settings: main folder path, theme, UI scale, keyboard shortcuts
- Annotated copies: saved as files in a "My notes" folder that mirrors the category structure; the original files are never modified
- Annotation index: original file path, copy file path, last edited date
- Lessons: id, title, date, done (yes/no), date marked done
- Goal: title, target date

## 3. Definition of done (MVP)
I can open the app and get to any file in my class materials in 2 clicks, without the folder being asked for again after the first run.
I can open any PDF, PNG or JPG inside the app, annotate it in test mode, and save it as a copy in "My notes" while the original stays unchanged.
I can add daily lessons, mark them done, and see how many days are left to my goal and how many lessons I've finished.

## 4. What we don't do
- No editing or overwriting original files
- No file types other than PDF, PNG and JPG (.jpg/.jpeg)
- No downloading materials from the school website; I add files to the folder myself
- No cloud sync, accounts or sharing
- No mobile, Mac or Linux version
- No OCR or text recognition on scanned files
- No reminders or notifications

---

# Bandicroc Projector: żywa specyfikacja

[English](#bandicroc-projector-living-spec) · **Polski**

Aktualizuj ten plik przy każdej zmianie w projekcie. Każdy większy prompt zaczyna się od niego. Część angielska i polska zawsze mówią to samo; zmieniaj obie naraz.

## 1. Co i dla kogo
Aplikacja na Windows 10 i Windows 11, która pokazuje dowolny folder z plikami PDF i obrazami (PNG, JPG) jako przejrzyste kategorie, głównie mój folder z materiałami do zajęć, otwiera je we wbudowanej przeglądarce z trybem testowym do robienia notatek i śledzi moje codzienne lekcje w drodze do celu.
Użytkownikiem jestem ja, uczeń, który pobiera materiały jako jeden folder z 4 podfolderami i chce je znajdować, czytać i z nimi pracować szybciej niż w Eksploratorze Windows i w przeglądarce.

## 2. Ekrany i dane

Ekrany:
- Pierwsze uruchomienie: wybór głównego folderu z materiałami (okno wyboru folderu albo przeciągnięcie i upuszczenie)
- Strona główna: podfoldery jako kafelki kategorii, plakietki ze statystykami (dni do celu, ukończone lekcje)
- Kategoria: lista/siatka plików w tym podfolderze, ze znacznikiem „ma notatki” przy plikach z adnotacjami
- Przeglądarka: PDF, PNG lub JPG z powiększaniem i przewijaniem; pasek trybu testowego (pióro, pole tekstowe, zakreślacz, gumka, kolory, rozmiary, cofnij/ponów, zapisz)
- Kalendarz: codzienne lekcje, kliknięcie oznacza jako zrobione, data celu, pozostałe dni, pasek postępu
- Ustawienia: rozmiar interfejsu, skróty klawiszowe, położenie głównego folderu
- Wygląd: motywy i kolory opisane w VISUALS.md

Zapisywane dane:
- Ustawienia: ścieżka głównego folderu, motyw, skala interfejsu, skróty klawiszowe
- Kopie z adnotacjami: zapisywane jako pliki w folderze „My notes”, który odwzorowuje strukturę kategorii; oryginalne pliki nigdy nie są zmieniane
- Indeks adnotacji: ścieżka oryginału, ścieżka kopii, data ostatniej edycji
- Lekcje: id, tytuł, data, zrobiona (tak/nie), data oznaczenia jako zrobionej
- Cel: tytuł, data docelowa

## 3. Definicja ukończenia (MVP)
Mogę otworzyć aplikację i dostać się do dowolnego pliku z materiałów w 2 kliknięciach, bez ponownego pytania o folder po pierwszym uruchomieniu.
Mogę otworzyć w aplikacji dowolny PDF, PNG lub JPG, robić na nim notatki w trybie testowym i zapisać go jako kopię w „My notes”, a oryginał zostaje bez zmian.
Mogę dodawać codzienne lekcje, oznaczać je jako zrobione i widzieć, ile dni zostało do celu i ile lekcji już ukończyłem.

## 4. Czego nie robimy
- Żadnej edycji ani nadpisywania oryginalnych plików
- Żadnych typów plików poza PDF, PNG i JPG (.jpg/.jpeg)
- Żadnego pobierania materiałów ze strony szkoły; pliki dodaję do folderu sam
- Żadnej synchronizacji z chmurą, kont ani udostępniania
- Żadnej wersji na telefon, Maca ani Linuxa
- Żadnego OCR ani rozpoznawania tekstu w skanach
- Żadnych przypomnień ani powiadomień

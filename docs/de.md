# Handsoff SC für Star Citizen 5.0

[Русский](ru.md) · [English](../README.md) · **Deutsch** · [简体中文](zh.md)

Kostenloses, unabhängiges Cockpit mit lokaler Spracherkennung, Schiffsprofilen und Server-Telemetrie. Weder RSI noch Cloud Imperium Games unterstützen oder empfehlen dieses Projekt.

[Android-APK](https://github.com/AlexYavorskiy/handsoff-sc/releases/download/v0.14.0/Handsoff-SC-0.14.0-Android.apk) · [Windows-ZIP](https://github.com/AlexYavorskiy/handsoff-sc/releases/download/v0.14.0/Handsoff-SC-0.14.0-Windows-x64.zip) · [Prüfsummen](https://github.com/AlexYavorskiy/handsoff-sc/releases/download/v0.14.0/SHA256SUMS-0.14.0.txt) · [Crew im Browser](https://github.com/AlexYavorskiy/handsoff-sc/releases/download/v0.14.0/Handsoff-Crew-0.14.0.html) · [Änderungen in 0.14.0](https://github.com/AlexYavorskiy/handsoff-sc/releases/tag/v0.14.0)

## Vor der Installation

Vorabversion. Die bisherigen Tests nutzen einen lokalen Testdienst und synthetische Sprache. Ein Test im Spiel mit echtem Mikrofon steht noch aus. Sprachbefehle können falsch verstanden werden. Zuerst die Demo ausprobieren und im Cockpit den Zustand kontrollieren.

- Android ab Version 9 mit aktuellem Android System WebView. Die signierte APK installieren.
- Windows 10/11 x64 mit .NET Framework 4.8 und [WebView2 Runtime](https://developer.microsoft.com/en-us/microsoft-edge/webview2/). Prüfsumme kontrollieren, die gesamte ZIP-Datei entpacken und `Handsoff SC.exe` starten. Die EXE hat keine Authenticode-Signatur. Java ist enthalten.

Beim ersten Start Deutsch wählen. Die Sprache gilt für Oberfläche und Spracherkennung. Änderungen unter Verbindung → Language erfordern eine neue Verbindung.

## Freisprechen und Profile

In der Demo auf das Mikrofon und dann **Freisprechen** tippen. Mikrofonzugriff erlauben. Sobald das Symbol grün ist, **„Vektor, Licht an“** sagen. Zwischen Befehlen die Auswertung abwarten. Die Tasten und die FPS-Anzeige bleiben nutzbar. Über **Einzelbefehl** ohne Aktivierungswort sprechen.

Über das Stiftsymbol ein Schiff, eine Taste und **Spracheingabe** wählen. Eigene Formulierungen ohne „Vektor“ getrennt für Ein- und Ausschalten eintragen und speichern. Die Belegung folgt dem Schiffsmodell, die Befehle gelten pro Sprache. Demo und Spiel haben getrennte Profile. Kritische Befehle müssen am Bildschirm bestätigt werden.

Zum Stoppen erneut auf das Mikrofon tippen. Windows nutzt das Standardmikrofon auch bei minimiertem Fenster. Ein Klick auf das Symbol im Infobereich stoppt die Aufnahme. Android trennt die Verbindung und beendet die Aufnahme im Hintergrund. Bei Schiffswechsel, Verlassen des Sitzes oder Verbindungsverlust wird Freisprechen beendet.

![Demo im Hochformat](handsoff-de.jpg)

## Verbindung

Im Spiel **Options → Comms, FOIP, VR & Head Tracking → Game Telemetry** aktivieren. Für Server-FPS und Netzwerkdaten **Game Telemetry Debug Info** einschalten. **Demo** antippen und die Game Telemetry Passphrase eingeben. Kein RSI-Passwort verwenden.

- Windows auf dem Spiel-PC und Android über USB verwenden **Local Only**. Für USB auf einem vertrauenswürdigen PC mit autorisiertem Telefon `adb reverse tcp:2942 tcp:2942` ausführen. Danach `adb reverse --remove tcp:2942` ausführen und USB-Debugging abschalten.
- Für WLAN **External** und die private IPv4-Adresse des PCs verwenden. Die Daten und der Code werden unverschlüsselt übertragen. Nur in einem vertrauenswürdigen Heimnetz verwenden. Keine Portweiterleitung einrichten. Danach auf **Local Only** zurückstellen.

Zuerst nur die Anzeige prüfen. Für Aktionen **Game Telemetry Actions** im Spiel und **Befehle erlauben** in der App einschalten und erneut verbinden. Pilotensitz einnehmen und Spielmenü schließen.

## Laptop als zweites Cockpit

Beide Rechner über LAN oder WLAN mit demselben vertrauenswürdigen Router verbinden. Auf dem Spiel-PC **External** einschalten und mit `ipconfig` die private IPv4 ermitteln. Auf dem Laptop **Demo → Spiel-PC im LAN** wählen, die IPv4 und die Game Telemetry Passphrase eingeben. Auf dem Spiel-PC wird keine Zusatzsoftware benötigt. Die Verbindung ist unverschlüsselt. Port 2942 nicht ins Internet freigeben. Danach **Local Only** wiederherstellen. Läuft das Spiel auf demselben PC, **Dieser PC** wählen.

Touchscreen, Maus und das Standardmikrofon des Laptops sind verfügbar. Im aktiven Fenster bedienen **1–9** die nummerierten Tasten, **F1–F5** wechseln den Bereich und **M** öffnet die Spracheingabe oder stoppt das Mikrofon. Dialoge sperren diese Kürzel. Steuerachsen und Zielen bleiben am Spiel-PC.

## Evakuierung

Öffne **Crew → Dauerhaft → Systeme** oder die [Onlinekarte](https://rooms-production-b6be8285.up.railway.app/). Zum Erstellen eines dauerhaften Raums brauchst du einen privaten Schlüssel. Gäste nutzen den Einladungslink oder den Raumcode.

Im Freisprechmodus meldest du mit „Crew, Hilfe bei Levski“ und „Crew, bestätigen“ einen Notruf. Ein Pilot sagt „Crew, Evakuierung übernehmen“ und bestätigt nach Prüfung des Rufzeichens und Orts mit „Crew, bestätigen“. Bei mehreren Notrufen den Ort oder das Rufzeichen anhängen. Die Karte zeigt Retter → Hilfesuchender. „Crew, am Einsatzort“ meldet die Ankunft, „Crew, Einsatz abgeben“ gibt den Einsatz frei. Der Hilfesuchende kann die Meldung löschen. Nur gemeldete Orte werden geteilt. Die Sprachansagen sind auf jedem Gerät separat einstellbar.

[Versionsverlauf](../CHANGELOG.md)

## Temporärer Raum

Öffne **Crew → Erstellen → Internet**, wähle Rufzeichen und Rolle und erstelle den Raum. Teile nur den achtstelligen Raumcode. Freunde wählen **Beitreten → Internet** oder öffnen die [Crew-Datei](https://github.com/AlexYavorskiy/handsoff-sc/releases/download/v0.14.0/Handsoff-Crew-0.14.0.html) in einem Browser mit WebRTC. Bis zu 16 Geräte einschließlich des Gastgebers können teilnehmen. Lass das Fenster des Gastgebers geöffnet. Sperre den Raum und starte die Bereitschaftsprüfung, sobald alle da sind.

Im Browser lassen sich Rollen und Aufträge verwalten. Sprachbefehle erfordern die App und eine Bestätigung innerhalb von 15 Sekunden. Crew-Aufträge lösen keine Schiffsaktionen aus. Der Raum läuft auf dem Gerät des Gastgebers. Im Internet vermittelt PeerJS die Verbindung. WebRTC kann Relais einsetzen und Netzwerkadressen für Teilnehmer sichtbar machen. Bei Netzwerkproblemen ist ein Beitritt eventuell nicht möglich. Übungsmodus und LAN funktionieren ohne externe Vermittlung. Ports 2942–2944 geschlossen halten und weder Spielpassphrase noch Kopplungscode weitergeben.

## Profile, Anzeigen und Landung

Unter **Profile synchronisieren → Auf diesem PC** auf einem Windows-PC die private IP-Adresse wählen, die Freigabe starten und den Code anzeigen. Kopple damit nur eigene Geräte im selben vertrauenswürdigen LAN. Tastenbelegung, Beschriftungen und Sprachbefehle werden pro Schiffsmodell abgeglichen. Der Anzeigemodus bleibt lokal. Wähle **Instrumente** am Laptop und **Tasten** am Telefon.

Unter **Landung** (F5) zeigt das Panel Vertikalgeschwindigkeit und den Höhenverlauf der letzten 15 Sekunden. Probiere **Testanflug** im Demomodus. Die optionalen Ansagen beziehen sich auf die Radarhöhe über Grund. Der Abstand des Fahrwerks zur Plattform kann abweichen. Bei fehlenden oder veralteten Daten verstummen die Ansagen. Der Pilot steuert den Anflug.

## Datenschutz und Hilfe

Telegram TinyASR verarbeitet Sprache lokal. Aufnahmen, Transkripte, Telemetrieverlauf und Zugangscode werden nicht gespeichert. Das Spiel erhält die Aktionskennung. Zum Löschen lokaler Profile die Android-App-Daten leeren oder nach dem Beenden unter Windows `%LOCALAPPDATA%\HandsoffSC` entfernen. [Datenschutz](../PRIVACY.md) · [Hilfe und Datenschutzfragen](https://github.com/AlexYavorskiy/handsoff-sc/issues) · [Vertrauliche Sicherheitsmeldung](https://github.com/AlexYavorskiy/handsoff-sc/security/advisories/new). Keine persönlichen Daten, Codes oder Telemetriedaten veröffentlichen.

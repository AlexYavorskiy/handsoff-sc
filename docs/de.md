# Handsoff SC für Star Citizen 5.0

[Русский](ru.md) · [English](../README.md) · **Deutsch** · [简体中文](zh.md)

Kostenloses, unabhängiges Cockpit mit lokaler Spracherkennung, Schiffsprofilen und Server-Telemetrie. Weder RSI noch Cloud Imperium Games unterstützen oder empfehlen dieses Projekt.

[Android-APK](https://github.com/AlexYavorskiy/handsoff-sc/releases/download/v0.3.0/Handsoff-SC-0.3.0-Android.apk) · [Windows-ZIP](https://github.com/AlexYavorskiy/handsoff-sc/releases/download/v0.3.0/Handsoff-SC-0.3.0-Windows-x64.zip) · [Prüfsummen](https://github.com/AlexYavorskiy/handsoff-sc/releases/tag/v0.3.0)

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

Touchscreen, Maus und das Standardmikrofon des Laptops sind verfügbar. Im aktiven Fenster bedienen **1–9** die nummerierten Tasten, **F1–F4** wechseln den Bereich und **M** öffnet die Spracheingabe oder stoppt das Mikrofon. Dialoge sperren diese Kürzel. Steuerachsen und Zielen bleiben am Spiel-PC.

## Datenschutz und Hilfe

Telegram TinyASR verarbeitet Sprache lokal. Aufnahmen, Transkripte, Telemetrieverlauf und Zugangscode werden nicht gespeichert. Das Spiel erhält die Aktionskennung. Zum Löschen lokaler Profile die Android-App-Daten leeren oder nach dem Beenden unter Windows `%LOCALAPPDATA%\HandsoffSC` entfernen. [Datenschutz](../PRIVACY.md) · [Hilfe und Datenschutzfragen](https://github.com/AlexYavorskiy/handsoff-sc/issues) · [Vertrauliche Sicherheitsmeldung](https://github.com/AlexYavorskiy/handsoff-sc/security/advisories/new). Keine persönlichen Daten, Codes oder Telemetriedaten veröffentlichen.

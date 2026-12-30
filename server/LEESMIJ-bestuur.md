# WaasUp bestuurderszone installeren (eenmalig, ±10 minuten)

De bestuurderszone staat op **waasup.be/bestuur**. Bestuurders melden zich aan met hun e-mailadres en een code van 6 cijfers die ze per mail krijgen. Er zijn geen wachtwoorden.

## Installeren

1. Maak in Google Drive een nieuwe Google Sheet: **WaasUp Bestuur**. Deel ze met niemand.
2. Menu **Extensies › Apps Script**. Wis wat er staat en plak de volledige inhoud van `WaasUp-bestuur.gs`. Klik op 💾 Opslaan.
3. Kies bovenaan de functie **installeer** en klik op **▶ Uitvoeren**. Geef toestemming als Google erom vraagt. In de Sheet verschijnen de tabbladen Bestuurders, Facturen, Boekingen, Instellingen en Logboek.
4. Vul het tabblad **Bestuurders** in, één rij per persoon:
   - E-mail: het adres waarmee die persoon zich aanmeldt
   - Naam: voornaam
   - Rol: `beheerder` (mag betalingen, uitgaven en gegevens van WaasUp invullen) of `bestuurder` (mag facturen maken en alles bekijken)
   - Actief: `ja`
5. Vul in het tabblad **Instellingen** bij `iban` het rekeningnummer van WaasUp in. Dit kan later ook in de bestuurderszone zelf, bij Gegevens WaasUp.
6. Rechtsboven **Implementeren › Nieuwe implementatie**. Kies bij het tandwiel **Web-app**.
   - Uitvoeren als: **Ik**
   - Wie heeft toegang: **Iedereen**
7. Klik **Implementeren** en geef toestemming (Google vraagt om Sheets en Mail te mogen gebruiken).
8. Kopieer de **Web-app-URL** (eindigt op `/exec`) en geef die aan Claude. Die komt in `assets/app-config.js` bij `WAASUP_BESTUUR_API`.

"Iedereen" betekent dat de pagina het script mag aanroepen. Gegevens geeft het script alleen aan wie met een geldige code is aangemeld.

## Iemand toevoegen of de toegang afnemen

Alleen in het tabblad **Bestuurders**. Zet Actief op `nee` of wis de rij, en die persoon is meteen afgemeld, ook op toestellen waar hij nog aangemeld was.

## Wat is vast

- Een factuur krijgt pas een nummer als ze definitief gemaakt wordt: JJJJ-001, JJJJ-002, ... per jaar van de factuurdatum.
- Een definitieve factuur kan via de bestuurderszone door niemand gewijzigd of verwijderd worden. Pas ook in de Sheet zelf niets aan definitieve facturen aan.
- Een boeking die bij een betaalde factuur hoort, ligt ook vast.
- Het tabblad **Logboek** toont wie wat deed en wanneer.

## Kalender, evenementen en social media

- Elke bestuurder ziet de drie onderdelen. De beheerder vult de kalender en de evenementen aan in de bestuurderszone zelf.
- Het tabblad **Social** wordt ingevuld met de cijfers uit Buffer: één rij per bericht per kanaal, met als Status `gepland` of `geplaatst`.
- Zet bij evenementen alleen aantallen, geen namen van deelnemers of vrijwilligers.

## Home en Het Schip

- Alles staat in één dashboard. Elke bestuurder ziet Home; de onderdelen onder "Het Schip" krijgt alleen de beheerder.
- De tabbladen **Stappen**, **Subsidies**, **Begroting** en **Overzicht** horen daarbij. Overzicht bevat de cijfers, meldingen, partners en mails.
- De pagina haalt elk kwartier de nieuwste gegevens uit de Sheet, behalve als iemand iets aan het invullen is.

## Verslagen van de vergaderingen

- De beheerder maakt, wijzigt en verwijdert verslagen. De andere bestuurders kunnen ze lezen en de bijlagen downloaden.
- De verslagen staan in het tabblad **Verslagen**. De bijlagen staan in de Drive-map **WaasUp Bestuur - bijlagen**. Deel die map met niemand.
- Eenmalig na deze uitbreiding: kies in Apps Script de functie **zetVerslagenKlaar**, klik op **▶ Uitvoeren** en geef toestemming voor Google Drive. Maak daarna een nieuwe versie van de implementatie (zie hieronder).

## Het script vernieuwen (na een wijziging)

1. Open de Sheet **WaasUp Bestuur** › **Extensies › Apps Script**, vervang alles door de nieuwe `WaasUp-bestuur.gs` en klik op 💾.
2. **Implementeren › Implementaties beheren** › potlood › Versie: **Nieuwe versie** › **Implementeren**. Het adres blijft hetzelfde.

Mails met de code vertrekken van het Google-account waarmee je dit installeert, met als naam "WaasUp" en antwoorden naar info@waasup.be.

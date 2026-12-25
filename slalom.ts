const ID_GRACZA = "23" //

let aktywna = false
let blokada = false
let graczX = 2
let meteorX = 0
let meteorY = 0
let punkty = 0
let tempo = 350

radio.setGroup(67)
basic.showIcon(IconNames.Diamond)

function czyPoprawneId(tekst: string): boolean {
    if (tekst.length == 0) return false
    for (let i = 0; i < tekst.length; i++) {
        let kod = tekst.charCodeAt(i)
        // Tylko widoczne ASCII (32-126), bez znaku '|' (124) oraz '\n' (10) i '\r' (13)
        if (kod < 32 || kod > 126 || kod == 124 || kod == 10 || kod == 13) {
            return false
        }
    }
    return true
}

function rysujPlansze() {
    basic.clearScreen()
    led.plot(graczX, 4)
    if (meteorY >= 0 && meteorY <= 4) {
        led.plot(meteorX, meteorY)
    }
}

function losujMeteor() {
    if (randint(0, 1) == 0) {
        meteorX = graczX
    } else {
        meteorX = randint(0, 4)
    }
    meteorY = 0
}

input.onButtonPressed(Button.A, function () {
    if (blokada) return
    if (!aktywna) {
        graczX = 2
        punkty = 0
        tempo = 350
        losujMeteor()
        aktywna = true
        rysujPlansze()
    } else if (graczX > 0) {
        led.unplot(graczX, 4)
        graczX -= 1
        led.plot(graczX, 4)
    }
})

input.onButtonPressed(Button.B, function () {
    if (blokada) return
    if (!aktywna) {
        // Podgląd przypisanego ID przed startem gry
        basic.showString(ID_GRACZA)
        basic.showIcon(IconNames.Diamond)
    } else if (graczX < 4) {
        led.unplot(graczX, 4)
        graczX += 1
        led.plot(graczX, 4)
    }
})

basic.forever(function () {
    if (aktywna) {
        basic.pause(tempo)
        if (!aktywna) return
        meteorY += 1
        rysujPlansze()

        if (meteorY == 4) {
            if (meteorX == graczX) {
                aktywna = false
                blokada = true
                basic.showIcon(IconNames.Skull)
                basic.pause(600)

                let wynikCalkowity = Math.floor(punkty)
                basic.showNumber(wynikCalkowity)

                if (czyPoprawneId(ID_GRACZA)) {
                    let wiadomosc = ID_GRACZA + "|" + wynikCalkowity
                    if (wiadomosc.length <= 19) {
                        radio.sendString(wiadomosc)
                        serial.writeLine(wiadomosc)
                    }
                }

                basic.showIcon(IconNames.Yes)
                basic.pause(600)
                basic.showIcon(IconNames.Diamond)
                blokada = false
            } else {
                punkty += 10
                if (tempo > 130) {
                    tempo -= 15
                }
                basic.pause(120)
                losujMeteor()
                rysujPlansze()
            }
        }
    } else {
        basic.pause(50)
    }
})

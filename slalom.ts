let aktywna = false
let blokada = false
let graczX = 2
let meteorX = 0
let meteorY = 0
let punkty = 0
let tempo = 350
let nrGracza = 1
let idGracza = "G1"
const adresAPI = "https://gra.dpalamar.pl/wyniki"

radio.setGroup(67)
basic.showIcon(IconNames.Diamond)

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
        nrGracza = (nrGracza % 9) + 1
        idGracza = "G" + nrGracza
        basic.showString(idGracza)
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
                basic.showNumber(punkty)

                let komunikat = "id:" + idGracza + ";wynik:" + punkty + ";adresAPI:" + adresAPI
                radio.sendString(komunikat)
                serial.writeLine(komunikat)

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

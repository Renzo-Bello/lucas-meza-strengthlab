#!/usr/bin/env python3
"""Genera los calendarios de recordatorios de Lucas.

Lee reminders-config.js y los nombres de las sesiones de published-program.js, y escribe
los archivos .ics que Lucas agrega a su calendario desde Inicio. Ejecuta, en la raíz:

    python3 tools/generar-recordatorios.py
"""
import datetime
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
DOMAIN = 'lucas-meza-strengthlab.renzo-bello.github.io'
WEEKDAYS = ['MO', 'TU', 'WE', 'TH', 'FR']


def read_js(name, prefix):
    text = (ROOT / name).read_text(encoding='utf-8').strip()
    if not text.startswith(prefix) or not text.endswith(';'):
        raise SystemExit(f'{name} no tiene el formato esperado ({prefix}…;).')
    return json.loads(text[len(prefix):-1])


def escape(text):
    return text.replace('\\', '\\\\').replace(';', '\\;').replace(',', '\\,').replace('\n', '\\n')


def fold(line):
    """Corta las líneas a 75 bytes sin partir caracteres UTF-8 (RFC 5545, 3.1)."""
    out, current = [], ''
    for char in line:
        limit = 75 if not out else 74
        if len((current + char).encode('utf-8')) > limit:
            out.append(current)
            current = char
        else:
            current += char
    out.append(current)
    return '\r\n '.join(out)


def calendar(name, events):
    lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//StrengthLab//Lucas Meza//ES', 'CALSCALE:GREGORIAN',
             'METHOD:PUBLISH', 'X-WR-CALNAME:' + escape(name)]
    for event in events:
        lines += event
    lines.append('END:VCALENDAR')
    return '\r\n'.join(fold(line) for line in lines) + '\r\n'


def alarm(text, trigger):
    return ['BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + escape(text), 'TRIGGER:' + trigger, 'END:VALARM']


def session_name(day):
    # «Lunes · empuje · banca» → «Empuje · banca».
    name = ' · '.join(day['name'].split(' · ')[1:]) or day['name']
    return name[:1].upper() + name[1:]


def training_events(config, days, stamp):
    start = datetime.date.fromisoformat(config['training']['startDate'])
    if start.weekday() != 0:
        raise SystemExit('training.startDate debe ser un lunes.')
    url = config['appUrl']
    events = []
    for index, day in enumerate(days):
        date = start + datetime.timedelta(days=index)
        name = session_name(day)
        for order, time in enumerate(config['training']['times']):
            hour, minute = (int(part) for part in time.split(':'))
            if order == 0:
                summary = f'Hoy entrenas: {name}'
                description = f'Día {index + 1} · {day["subtitle"]}\nAbre StrengthLab para ver la pauta y registrar tus series: {url}'
            else:
                summary = f'¿Ya entrenaste? Hoy toca {name}'
                description = f'Si aún no entrenas, hoy toca el día {index + 1}. Al terminar, registra tus series y toca Finalizar sesión: {url}'
            events.append([
                'BEGIN:VEVENT',
                f'UID:entrenamiento-dia{index + 1}-{hour:02d}{minute:02d}@{DOMAIN}',
                'DTSTAMP:' + stamp,
                f'DTSTART:{date:%Y%m%d}T{hour:02d}{minute:02d}00',
                'DURATION:PT15M',
                'RRULE:FREQ=WEEKLY;BYDAY=' + WEEKDAYS[index],
                'SUMMARY:' + escape(summary),
                'DESCRIPTION:' + escape(description),
                'URL:' + url,
                'TRANSP:TRANSPARENT',
                *alarm(summary, 'PT0M'),
                'END:VEVENT',
            ])
    return events


def meeting_event(config, stamp):
    meeting = config['meeting']
    first = datetime.date.fromisoformat(meeting['firstDate'])
    every = meeting['everyDays']
    rule = f'RRULE:FREQ=WEEKLY;INTERVAL={every // 7}' if every % 7 == 0 else f'RRULE:FREQ=DAILY;INTERVAL={every}'
    link = meeting['url']
    report = f'Lleva tu reporte semanal de StrengthLab para revisarlo juntos: {config["appUrl"]}'
    if meeting['time']:
        hour, minute = (int(part) for part in meeting['time'].split(':'))
        when = [f'DTSTART:{first:%Y%m%d}T{hour:02d}{minute:02d}00', f'DURATION:PT{meeting["durationMinutes"]}M']
        alarms = alarm('Mañana tienes feedback con Renzo por Meet', '-P1D') + \
            alarm('En 30 minutos: feedback con Renzo por Meet', '-PT30M')
        transparency = 'OPAQUE'
    else:
        # Sin hora fija: evento de todo el día con avisos el día antes y ese día a las 09:00.
        when = [f'DTSTART;VALUE=DATE:{first:%Y%m%d}', f'DTEND;VALUE=DATE:{first + datetime.timedelta(days=1):%Y%m%d}']
        alarms = alarm('Mañana tienes feedback con Renzo por Meet', '-PT15H') + \
            alarm('Hoy tienes feedback con Renzo por Meet', 'PT9H')
        transparency = 'TRANSPARENT'
    intro = f'Reunión de feedback cada {every} días por Google Meet.'
    join = f'Enlace de Meet: {link}' if link else 'Renzo te enviará la hora y el enlace de Meet.'
    event = [
        'BEGIN:VEVENT',
        f'UID:feedback-meet@{DOMAIN}',
        'DTSTAMP:' + stamp,
        *when,
        rule,
        'SUMMARY:' + escape(meeting['title']),
        'DESCRIPTION:' + escape(f'{intro}\n{join}\n{report}'),
        'URL:' + (link or config['appUrl']),
        *(['LOCATION:' + escape(link)] if link else []),
        'TRANSP:' + transparency,
        *alarms,
        'END:VEVENT',
    ]
    return [event]


def main():
    config = read_js('reminders-config.js', 'window.LUCAS_REMINDERS = ')
    days = read_js('published-program.js', 'window.LUCAS_PROGRAM = ')['days']
    if len(days) != 5:
        raise SystemExit('La pauta publicada necesita cinco días.')
    stamp = datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%SZ')
    outputs = {
        config['files']['training']: calendar('StrengthLab · Entrenamiento', training_events(config, days, stamp)),
        config['files']['meeting']: calendar('StrengthLab · Feedback', meeting_event(config, stamp)),
    }
    for name, content in outputs.items():
        path = ROOT / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(content.encode('utf-8'))
        print('Escrito', name)


if __name__ == '__main__':
    main()

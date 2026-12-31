#!/bin/bash
# מתקין על טלפון מדומה, מדמה וואטסאפ, ובודק מה בדיוק הגיע לשרת מדומה
set -uo pipefail
cd "$(dirname "$0")"; mkdir -p out; A="adb"; PK=il.co.vivilonot.wa; TOK=$(printf 'ab%.0s' {1..24}); FAIL=0
cat > /tmp/srv.py <<'P'
import http.server,json,sys
class H(http.server.BaseHTTPRequestHandler):
    def do_POST(s):
        b=s.rfile.read(int(s.headers['Content-Length'])).decode('utf-8')
        open('/tmp/log.txt','a',encoding='utf-8').write(json.dumps([s.path,s.headers.get('apikey'),s.headers.get('Content-Type'),b],ensure_ascii=False)+'\n')
        r=b'true' if b.startswith('ab') else b'false'
        s.send_response(200);s.send_header('Content-Length',str(len(r)));s.end_headers();s.wfile.write(r)
    def log_message(s,*a):pass
http.server.ThreadingHTTPServer(('0.0.0.0',8099),H).serve_forever()
P
: > /tmp/log.txt; python3 /tmp/srv.py & SRV=$!; sleep 1
shot(){ $A exec-out screencap -p > "out/$1.png"; }
tap(){ for i in 1 2 3 4 5; do $A shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; $A exec-out cat /sdcard/u.xml > /tmp/u.xml; XY=$(python3 - "$1" <<'P'
import re,sys
for n in re.findall(r'<node [^>]*>',open('/tmp/u.xml',encoding='utf-8').read()):
    if 'text="%s"'%sys.argv[1] in n and 'clickable="true"' in n:
        a=list(map(int,re.findall(r'\d+',re.search(r'bounds="([^"]*)"',n)[1])));print((a[0]+a[2])//2,(a[1]+a[3])//2);break
P
); [ -n "$XY" ] && { $A shell input tap $XY; return 0; }; sleep 1; done; echo "לא נמצא כפתור: $1"; return 1; }
fake(){ $A shell "am start -n com.whatsapp.w4b/.Fake --es mode '$1' --es who '$2' --es text '$3'" >/dev/null; sleep 2; }
last(){ tail -1 /tmp/log.txt | python3 -c 'import sys,json;l=sys.stdin.read();print(json.loads(l)[3].replace("\n","|")) if l.strip() else print("")'; }
N(){ wc -l < /tmp/log.txt; }
is(){ G=$(last); if [ "$G" = "$TOK $2" ]; then echo "V $1"; else echo "X $1 · ציפינו [$2] התקבל [${G#$TOK }]"; FAIL=1; fi; }
none(){ if [ "$(N)" = "$2" ]; then echo "V $1"; else echo "X $1 · נשלח [$(last)]"; FAIL=1; fi; }
$A install -g out/test.apk >/dev/null; $A install -g out/fake.apk >/dev/null
$A shell am start -n $PK/.Main >/dev/null; sleep 4; shot 1-start
$A shell cmd notification allow_listener $PK/$PK.Listener; sleep 2
fake msg "לפני חיבור" "x"; none "בלי חיבור לא נשלח כלום" 0; fake cancel "לפני חיבור" x
$A shell "am start -a android.intent.action.VIEW -d 'viwa://connect?k=xyz'" >/dev/null; sleep 2; shot 2-badlink; tap "סגירה"; none "קישור לא תקין נדחה" 0
$A shell "am start -a android.intent.action.VIEW -d 'viwa://connect?k=$TOK'" >/dev/null; sleep 2; shot 3-confirm; none "לא מתחבר לפני אישור" 0
tap "חיבור"; sleep 5; is "דופק אחרי חיבור" "+||"; shot 4-connected
fake msg "דנה כהן" "שלום, מתי מגיעים?"; is "הודעה חדשה" "+|דנה כהן|שלום, מתי מגיעים?"
fake msg "דנה כהן" "ומה המחיר?"; is "הודעה שנייה" "+|דנה כהן|ומה המחיר?"
fake reply "דנה כהן" "מחר בעשר"; is "ענו מתוך ההתראה" "-|דנה כהן|"
fake msg "+972 52-123-4567" "היי"; is "מספר לא שמור" "+|+972 52-123-4567|היי"
C=$(N); fake group "משפחה" "בוקר טוב"; none "קבוצה לא נשלחת" $C; fake summary x x; none "סיכום לא נשלח" $C; fake call "דנה כהן" x; none "שיחה פעילה לא נשלחת" $C
$A shell "cmd notification post -t 'סוד' tg 'הודעה מאפליקציה אחרת'" >/dev/null 2>&1; sleep 2; none "אפליקציה אחרת לא נקראת" $C
fake cancel "+972 52-123-4567" x; is "פתחו את השיחה" "-|+972 52-123-4567|"
kill $SRV; sleep 1; C=$(N); fake msg "יוסי" "ראשונה"; fake msg "יוסי" "שנייה"; none "בלי קליטה לא אבד כלום בדרך" $C; $A shell am start -n $PK/.Main >/dev/null; sleep 3; shot 5-offline
python3 /tmp/srv.py & SRV=$!; sleep 1; $A shell cmd jobscheduler run -f $PK 1 >/dev/null; sleep 4; is "נשלח כשהקליטה חזרה, רק האחרונה" "+|יוסי|שנייה"
[ "$(N)" = "$((C+1))" ] && echo "V נשלח פעם אחת" || { echo "X נשלח $(( $(N)-C )) פעמים"; FAIL=1; }
$A shell cmd jobscheduler run -f $PK 2 >/dev/null; sleep 3; is "דופק כל 6 שעות" "+||"
grep -q '"/rest/v1/rpc/wa_note", "testkey", "text/plain' /tmp/log.txt && echo "V כתובת, מפתח וסוג תוכן" || { echo "X כותרות"; head -1 /tmp/log.txt; FAIL=1; }
$A shell am start -n $PK/.Main >/dev/null; sleep 3; shot 6-final; $A shell input swipe 300 900 300 200; sleep 1; shot 7-scrolled
$A logcat -d | grep -E "FATAL|AndroidRuntime.*$PK" && { echo "X קריסה"; FAIL=1; } || echo "V בלי קריסות"
kill $SRV; exit $FAIL

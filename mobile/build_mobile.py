# -*- coding: utf-8 -*-
"""
YAGUBU 모바일 화면 생성기

PC 화면(../index.html)의 화면 요소를 그대로 가져와 모바일 화면(index.html)을 만든다.
기능은 PC의 ../script.js 가 그대로 처리하므로, 모바일은 배치(mobile.css)와
아래 탭 바(mobile.js)만 따로 가진다.

  - PC 화면(index.html)을 고친 뒤에는 이 스크립트를 다시 실행하면 모바일도 맞춰진다.
      python mobile/build_mobile.py
  - 모바일 index.html 은 직접 고치지 말 것 (다시 생성하면 덮어써짐).
    배치는 mobile.css, 탭·뒤로 가기 동작은 mobile.js 에서 고친다.
"""
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
PC_HTML = os.path.join(HERE, '..', 'index.html')
OUT_HTML = os.path.join(HERE, 'index.html')

# PC 화면의 상대 경로 파일 → 모바일 폴더 기준 경로
LOCAL_SCRIPTS = ['supabase-config.js', 'script.js']

HEAD = '''<!DOCTYPE html>
<!--
  YAGUBU 모바일 화면 — 자동 생성 파일 (build_mobile.py)
  · 직접 고치지 마세요. PC 화면(../index.html)을 고친 뒤 build_mobile.py 를 다시 실행하세요.
  · 기능: PC 화면과 같은 ../script.js 사용 (로그인·등록·수정·삭제·기록지·엑셀 모두 동일)
  · 배치: mobile.css / 아래 탭·뒤로 가기·앱 설치 안내: mobile.js / 홈 화면 설치: manifest.webmanifest + sw.js
-->
<html lang="ko">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <meta name="theme-color" content="#0f2a1b">
    <meta name="apple-mobile-web-app-capable" content="yes">
    <meta name="mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
    <meta name="apple-mobile-web-app-title" content="YAGUBU">
    <link rel="manifest" href="manifest.webmanifest">
    <link rel="icon" type="image/png" sizes="192x192" href="icons/icon-192.png">
    <link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
    <title>YAGUBU</title>
    <link rel="stylesheet" href="../style.css">
    <link rel="stylesheet" href="mobile.css">
</head>
'''

TABBAR = '''
    <!-- 모바일: 아래 탭 바 (mobile.js) -->
    <nav class="m-tabbar" id="mTabbar" aria-label="화면 이동">
        <button type="button" data-mtab="home" class="on"><span class="m-ic">🏠</span>홈</button>
        <button type="button" data-mtab="season"><span class="m-ic">📋</span>기록·일정</button>
        <button type="button" data-mtab="community"><span class="m-ic">💬</span>커뮤니티</button>
        <button type="button" data-mtab="gallery"><span class="m-ic">🖼️</span>갤러리</button>
        <button type="button" data-mtab="team"><span class="m-ic">🏟️</span>팀</button>
    </nav>
'''


def build():
    with open(PC_HTML, encoding='utf-8') as f:
        src = f.read()

    m = re.search(r'<body([^>]*)>(.*)</body>', src, re.S | re.I)
    if not m:
        sys.exit('PC index.html 에서 <body> 를 찾지 못했습니다.')
    body_attrs, body = m.group(1), m.group(2)

    # 1) PC 로컬 스크립트 경로를 한 단계 위로
    for name in LOCAL_SCRIPTS:
        before = body
        body = body.replace('src="%s"' % name, 'src="../%s"' % name)
        if body == before:
            print('주의: PC 화면에서 %s 를 찾지 못했습니다.' % name)

    # 1-1) 안내 문구: 휴대폰에서는 "더블클릭" 대신 "두 번 탭" (동작은 mobile.js 가 연결)
    n_hint = body.count('더블클릭')
    body = body.replace('더블클릭', '두 번 탭')

    # 2) 표는 가로로 밀어서 볼 수 있게 감싸기
    body, n_tables = re.subn(r'(<table\b.*?</table>)', r'<div class="m-xscroll">\1</div>', body, flags=re.S | re.I)

    # 3) 탭 바는 본문 끝(스크립트 앞)에, mobile.js 는 script.js 뒤에
    first_script = re.search(r'\n\s*<script\b[^>]*\bsrc=', body)
    if not first_script:
        sys.exit('PC index.html 에서 외부 스크립트 위치를 찾지 못했습니다.')
    body = body[:first_script.start()] + TABBAR + body[first_script.start():]
    body = body.replace('src="../script.js"></script>',
                        'src="../script.js"></script>\n    <script src="mobile.js"></script>')
    if 'src="mobile.js"' not in body:
        sys.exit('script.js 뒤에 mobile.js 를 넣지 못했습니다.')

    # 4) 아이디 개수 점검 (PC 화면과 같아야 script.js 가 모두 연결됨)
    pc_ids = re.findall(r'\bid="([^"]+)"', m.group(2))
    mo_ids = re.findall(r'\bid="([^"]+)"', body)
    missing = sorted(set(pc_ids) - set(mo_ids))
    if missing:
        sys.exit('PC 화면 요소 중 빠진 아이디: %s' % ', '.join(missing))

    out = HEAD + '<body%s class="m-app">' % body_attrs + body + '</body>\n</html>\n'
    with open(OUT_HTML, 'w', encoding='utf-8', newline='\n') as f:
        f.write(out)

    print('생성 완료: %s' % OUT_HTML)
    print('  PC 화면 요소 아이디 %d개 모두 포함, 표 %d개 가로 스크롤 처리, 안내 문구 %d곳 "두 번 탭"으로 변경'
          % (len(set(pc_ids)), n_tables, n_hint))


if __name__ == '__main__':
    build()

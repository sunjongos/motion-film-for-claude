#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Smart router + director-loop ledger tests (no network, no render).  python -m pytest tests/test_router.py"""
import json, subprocess, sys, tempfile, unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'scripts'))
import route


def stage(*a):
    return subprocess.run([sys.executable, str(ROOT / 'scripts' / 'stage.py'), *map(str, a)], capture_output=True, text=True, encoding='utf-8')


class TestRouter(unittest.TestCase):
    def test_regression_set(self):
        self.assertEqual(route.selftest(), 0)

    def test_vague_brief_is_too_tough_with_questions(self):
        d = route.decide('멋진 애니메이션을 만들어 줘', p=route.CLOUD)
        self.assertEqual(d['verdict'], 'TOO TOUGH'); self.assertTrue(d['questions'])

    def test_environment_decides_the_mode_not_the_fit(self):
        b = '복리가 왜 무서운지 곡선 그래프로 설명'
        self.assertEqual(route.decide(b, p=route.CLOUD)['mode'], 'borrow')
        self.assertEqual(route.decide(b, p=route.PC)['mode'], 'native')
        self.assertEqual(route.decide(b, p=route.CLOUD, have=['pc-bridge'])['mode'], 'handoff')

    def test_assumed_signals_do_not_pass_at_d3(self):
        d = route.decide('우리 병원 소개 영상', audience='public', forced=dict(style=2), p=route.CLOUD)
        self.assertEqual(d['verdict'], 'TOO TOUGH')

    def test_patient_identifiers_stop_the_job(self):
        d = route.decide('환자 실명이 보이는 수술 전후 사진 영상', audience='public', p=route.CLOUD)
        self.assertEqual(d['verdict'], 'NO'); self.assertTrue(d['kills'])

    def test_licence_gates_are_attached(self):
        d = route.decide('수묵화 스타일로 병원 역사 소개', p=route.CLOUD)
        self.assertTrue(any('복제 금지' in g for g in d['gates']))

    def test_report_first_sentence_is_the_conclusion(self):
        md = route.to_md(route.decide('도미노가 연쇄로 쓰러지는 장면', p=route.CLOUD))
        self.assertTrue(md.splitlines()[0].startswith('대표님, 이 주제는 R7'))
        self.assertIn('외부 모델 미호출', md)


class TestStageLadder(unittest.TestCase):
    def test_order_is_enforced_and_only_words_approve(self):
        with tempfile.TemporaryDirectory() as t:
            d = Path(t) / 'p'; r = Path(t) / 'route.json'
            self.assertEqual(stage('init', d, '--topic', '시험', '--final', '120').returncode, 0)
            self.assertNotEqual(stage('init', Path(t) / 'q', '--topic', '시험', '--final', '300').returncode, 0)
            r.write_text(json.dumps(route.decide('도미노가 연쇄로 쓰러지는 장면', p=route.CLOUD), ensure_ascii=False), encoding='utf-8')
            self.assertNotEqual(stage('lock', d, 'route', '--file', r).returncode, 0)          # style first
            self.assertNotEqual(stage('lock', d, 'style', '도트 · 원테이크').returncode, 0)     # needs the user's words
            self.assertEqual(stage('lock', d, 'style', '도트 · 원테이크', '--words', '2번').returncode, 0)
            self.assertEqual(stage('lock', d, 'route', '--file', r).returncode, 0)
            f = Path(t) / 's.mp4'; f.write_bytes(b'')
            self.assertNotEqual(stage('submit', d, 'cut30', f, '--qa', 'PASS').returncode, 0)   # 5 s first
            self.assertNotEqual(stage('submit', d, 'sample5', f).returncode, 0)                 # QA first
            self.assertNotEqual(stage('approve', d, 'sample5', '--words', 'OK').returncode, 0)  # nothing shown yet
            S = json.loads((d / 'project.json').read_text(encoding='utf-8'))
            self.assertIsNone(S['stages']['sample5']['approved'])

    def test_too_tough_route_cannot_be_locked(self):
        with tempfile.TemporaryDirectory() as t:
            d = Path(t) / 'p'; r = Path(t) / 'route.json'
            stage('init', d, '--topic', '시험'); stage('lock', d, 'style', '미정', '--words', '알아서 해')
            r.write_text(json.dumps(route.decide('멋진 애니메이션', p=route.CLOUD), ensure_ascii=False), encoding='utf-8')
            self.assertNotEqual(stage('lock', d, 'route', '--file', r).returncode, 0)


class TestAdapters(unittest.TestCase):
    def test_engine_exposes_adapter_helpers(self):
        js = (ROOT / 'scripts' / 'engine.js').read_text(encoding='utf-8')
        for name in ('function physAt(', 'function physHit(', 'async function fxSheet(', 'function fxFrame('):
            self.assertIn(name, js)

    def test_no_third_party_docs_are_vendored(self):
        for p in ROOT.rglob('*'):
            self.assertNotIn(p.name, ('STYLE.md', 'DIRECTOR.md'), f'{p} looks like a vendored Lemo-Opuscar doc')


if __name__ == '__main__':
    unittest.main()

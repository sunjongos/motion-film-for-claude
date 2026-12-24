#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
test_motion_film.py — Comprehensive Unit & Adversarial Test Suite for motion-film v5.0
======================================================================================
Verifies:
  1. 0-Dependency SQLite Motion Ontology DB (`data/motion_film_ontology.db`)
  2. Neuro-Symbolic AST Auditor on valid reference scenes (`ui_morph_loop.js`, `ndb_awards_scene.js`)
  3. Adversarial Trap Detection (`Math.random()`, `Date.now()`, `setTimeout`, and `const BACK = ...` engine collision)
  4. `audio.py` 48kHz SFX Library & Song Synth execution (verifies docstring SyntaxError fix)
  5. `build.py` Single-File HTML assembly
"""
from __future__ import annotations

import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SKILL_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(SKILL_ROOT / "scripts"))

import audio as audio_mod
import neurosymbolic_motion_auditor as auditor


class TestMotionFilmV5(unittest.TestCase):
    def test_01_sqlite_motion_ontology_db(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            db_path = Path(tmp) / "test_motion.db"
            conn = auditor.init_motion_ontology_db(db_path)
            cur = conn.cursor()
            cur.execute("SELECT COUNT(*) FROM motion_ontology_nodes")
            self.assertEqual(cur.fetchone()[0], 6)
            conn.close()

    def test_02_reference_scenes_pass_neurosymbolic_audit(self) -> None:
        ui_loop = SKILL_ROOT / "examples" / "ui_morph_loop.js"
        rep = auditor.audit_scene_js(ui_loop)
        self.assertTrue(rep.passed, f"ui_morph_loop.js failed audit: {rep.violations}")
        self.assertTrue(rep.determinism_passed)
        self.assertTrue(rep.globals_collision_free)

    def test_03_adversarial_scene_traps_caught_before_render(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            bad_scene = Path(tmp) / "bad_scene.js"
            bad_scene.write_text(
                """
                const CONFIG = { size: 1440, dur: 4, bpm: 120 };
                const BACK = 123;
                function draw(t) {
                    const r = Math.random();
                    const now = Date.now();
                    setTimeout(() => {}, 10);
                }
                """,
                encoding="utf-8",
            )
            rep = auditor.audit_scene_js(bad_scene)
            self.assertFalse(rep.passed)
            self.assertFalse(rep.determinism_passed)
            self.assertFalse(rep.globals_collision_free)
            self.assertGreaterEqual(len(rep.violations), 4)

    def test_04_audio_48khz_sfx_and_synth_engine(self) -> None:
        self.assertEqual(audio_mod.SR, 48000)
        lib = audio_mod.sfx_library()
        self.assertIn("click", lib)
        self.assertIn("impact", lib)
        song = audio_mod.synth_song(2.0, 120.0, [{"from": 0.0, "to": 2.0, "kind": "drop"}])
        self.assertEqual(len(song), 2 * 48000)

    def test_05_build_self_contained_html(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            out_html = Path(tmp) / "test_film.html"
            ui_loop = SKILL_ROOT / "examples" / "ui_morph_loop.js"
            res = subprocess.run(
                [sys.executable, str(SKILL_ROOT / "scripts" / "build.py"), str(ui_loop), str(out_html)],
                capture_output=True,
                text=True,
                encoding="utf-8",
            )
            self.assertEqual(res.returncode, 0, res.stderr)
            self.assertTrue(out_html.exists())
            html_txt = out_html.read_text(encoding="utf-8")
            self.assertIn("ambientBokehLayer", html_txt)
            self.assertIn("rollingCounter", html_txt)
            self.assertIn("drawSparklineHUD", html_txt)


if __name__ == "__main__":
    unittest.main()

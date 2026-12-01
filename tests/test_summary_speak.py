"""The Flipbook summary's 🔊 and 🎙 Duo: read by Gemini's text-to-speech (owner, 1 Dec 2026)."""
import base64
import io
import json
import os
from pathlib import Path
import sys
import unittest
import wave
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import server


def gemini_audio(pcm, mime='audio/L16;codec=pcm;rate=24000'):
    body = json.dumps({'candidates': [{'content': {'parts': [{'inlineData': {'mimeType': mime, 'data': base64.b64encode(pcm).decode()}}]}}]}).encode()
    response = mock.MagicMock()
    response.read.return_value = body
    response.__enter__.return_value = response
    return response


class SpeakTests(unittest.TestCase):
    def test_pcm_becomes_wav(self):
        with mock.patch.dict(os.environ, {'GEMINI_API_KEY': 'k', 'GEMINI_TTS_MODEL': '', 'GEMINI_TTS_VOICE': ''}), \
                mock.patch('urllib.request.urlopen', return_value=gemini_audio(b'\x01\x00' * 2400)) as call:
            audio = server.gemini_speech('Halo semuanya.', 'id-ID')
        with wave.open(io.BytesIO(audio)) as w:
            self.assertEqual((w.getnchannels(), w.getsampwidth(), w.getframerate(), w.getnframes()), (1, 2, 24000, 2400))
        request = call.call_args[0][0]
        self.assertIn('gemini-2.5-flash-preview-tts:generateContent', request.full_url)
        sent = json.loads(request.data)
        self.assertEqual(sent['generationConfig']['responseModalities'], ['AUDIO'])
        self.assertEqual(sent['generationConfig']['speechConfig']['voiceConfig']['prebuiltVoiceConfig']['voiceName'], 'Kore')
        self.assertIn('Halo semuanya.', sent['contents'][0]['parts'][0]['text'])

    def test_two_hosts(self):
        with mock.patch.dict(os.environ, {'GEMINI_API_KEY': 'k', 'GEMINI_TTS_VOICE': '', 'GEMINI_TTS_VOICE_B': ''}), \
                mock.patch('urllib.request.urlopen', return_value=gemini_audio(b'\x00\x00' * 10)) as call:
            server.gemini_speech('', 'id-ID', [{'s': 'A', 't': 'Halo.'}, {'s': 'B', 't': 'Hai juga.'}])
        sent = json.loads(call.call_args[0][0].data)
        voices = sent['generationConfig']['speechConfig']['multiSpeakerVoiceConfig']['speakerVoiceConfigs']
        self.assertEqual([(v['speaker'], v['voiceConfig']['prebuiltVoiceConfig']['voiceName']) for v in voices], [('Rina', 'Kore'), ('Bima', 'Puck')])
        self.assertIn('Rina: Halo.\nBima: Hai juga.', sent['contents'][0]['parts'][0]['text'])

    def test_duo_script(self):
        talk = 'Rina: Halo semua!\n**Bima:** Hai, Rina.\nlanjutan kalimat Bima.\nRina: Buku ini tentang primbon.\nBima: Menarik sekali.'
        with mock.patch.object(server, 'ai_chat', return_value=talk) as chat:
            lines = server.summary_duo('Primbon Jawa adalah warisan budaya (hlm. 4).', 'id-ID')
        self.assertEqual(lines[1], {'s': 'B', 't': 'Hai, Rina. lanjutan kalimat Bima.'})
        self.assertEqual([l['s'] for l in lines], ['A', 'B', 'A', 'B'])
        self.assertNotIn('hlm. 4', chat.call_args[0][1], 'page references are left out')

    def test_no_key(self):
        with mock.patch.dict(os.environ, {'GEMINI_API_KEY': ''}):
            with self.assertRaises(RuntimeError):
                server.gemini_speech('Halo.')

    def test_hourly_limit(self):
        server.SPEAK_HITS.clear()
        self.assertTrue(all(server.speak_allowed('u1', 1000 + i) for i in range(server.SPEAK_PER_HOUR)))
        self.assertFalse(server.speak_allowed('u1', 2000))
        self.assertTrue(server.speak_allowed('u2', 2000))
        self.assertTrue(server.speak_allowed('u1', 1000 + 3601 + server.SPEAK_PER_HOUR))


if __name__ == '__main__':
    unittest.main()

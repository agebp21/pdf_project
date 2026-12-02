// When a Basic member's free trial credits (or the 7-day trial) are used up, the server answers 402 with an
// "upgrade" link: show a dialog and take them to the price list (owner, 2 Dec 2026). Works for every page that
// loads this file, whichever code made the request.
(function () {
  if (window.__mfTrialEnd || typeof window.fetch !== 'function') return;
  window.__mfTrialEnd = true;
  var original = window.fetch, shown = 0;
  var id = function () { try { return !(window.I18N && I18N.get() === 'en'); } catch (e) { return true; } };
  function ended(data) {
    if (Date.now() - shown < 15000) return;
    shown = Date.now();
    var go = function () { location.href = data.upgrade || '/harga'; };
    var text = {
      title: id() ? 'Kredit coba gratis habis' : 'Free trial credits used up',
      ok: id() ? 'Lihat paket' : 'See plans', cancel: id() ? 'Nanti' : 'Later'
    };
    if (window.MFDialog && MFDialog.confirm) {
      MFDialog.confirm({ title: text.title, message: data.error, ok: text.ok, cancel: text.cancel, icon: '👑' }).then(function (yes) { if (yes) go(); });
    } else go();
  }
  window.fetch = function (input) {
    var promise = original.apply(this, arguments);
    var url = ''; try { url = String(input && input.url || input); } catch (e) {}
    if (url.indexOf('/api/') === -1) return promise;
    promise.then(function (response) {
      if (response.status !== 402) return;
      response.clone().json().then(function (data) {
        if (data && data.upgrade && /coba gratis|free trial/i.test(data.error || '')) ended(data);
      }).catch(function () {});
    }).catch(function () {});
    return promise;
  };
})();

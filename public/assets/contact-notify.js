/*
  Inquiry notifications.
  When a visitor submits an inquiry form, the details are sent to the site's
  own notification endpoint (a Netlify function), which forwards them to
  Telegram and email. Nothing is stored in the browser and nothing is shown on
  the page. The site's normal Netlify form submission still runs.
*/
(function () {
  "use strict";

  var ENDPOINT = "/api/notify";
  var MAX_FIELD = 900;

  function field(data, name) {
    var value = data.get(name);
    return typeof value === "string" ? value.trim() : "";
  }

  function read(data) {
    var payload = {
      name: field(data, "name").slice(0, MAX_FIELD),
      email: field(data, "email").slice(0, MAX_FIELD),
      company: field(data, "company").slice(0, MAX_FIELD),
      service: field(data, "service").slice(0, MAX_FIELD),
      budget: field(data, "budget").slice(0, MAX_FIELD),
      timeline: field(data, "timeline").slice(0, MAX_FIELD),
      form: field(data, "form-name").slice(0, MAX_FIELD),
      message: (field(data, "message") || field(data, "details")).slice(0, MAX_FIELD),
      "bot-field": field(data, "bot-field")
    };
    return payload;
  }

  function notify(payload) {
    var body = JSON.stringify(payload);

    try {
      if (
        navigator.sendBeacon &&
        navigator.sendBeacon(ENDPOINT, new Blob([body], { type: "application/json" }))
      ) {
        return;
      }
    } catch (error) {
      /* fall through to fetch */
    }

    try {
      fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: body,
        keepalive: true
      }).catch(function () {});
    } catch (error) {
      /* notification is best effort */
    }
  }

  document.addEventListener(
    "submit",
    function (event) {
      var form = event.target;
      if (!form || !form.classList || !form.classList.contains("inquiry-form")) {
        return;
      }

      var data;
      try {
        data = new FormData(form);
      } catch (error) {
        return;
      }

      // Honeypot filled in means a bot: stay silent.
      if (field(data, "bot-field")) {
        return;
      }
      if (!field(data, "name") && !field(data, "email")) {
        return;
      }

      notify(read(data));
    },
    true
  );
})();

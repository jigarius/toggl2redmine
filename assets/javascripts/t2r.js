// javascripts/t2r/storage.ts
var LocalStorage = class {
  constructor(prefix) {
    this._prefix = prefix;
    if (typeof window["localStorage"] === "undefined") {
      throw new Error("Missing browser feature: localStorage");
    }
  }
  get prefix() {
    return this._prefix;
  }
  get(key, fallback = void 0) {
    const value = window.localStorage.getItem(this.prefix + key);
    if (value !== null) {
      return value;
    }
    return fallback;
  }
  set(key, value) {
    if (value === null || typeof value === "undefined") {
      return this.delete(key);
    }
    try {
      window.localStorage.setItem(this.prefix + key, value.toString());
      return value;
    } catch (e) {
      console.error("Value not representable as string", value);
      throw new Error("Value could not be stored");
    }
  }
  delete(key) {
    const value = this.get(key);
    window.localStorage.removeItem(this.prefix + key);
    return value;
  }
};
var TemporaryStorage = class {
  constructor() {
    this.data = {};
  }
  get(key, fallback = void 0) {
    if (typeof this.data[key] !== "undefined") {
      return this.data[key];
    }
    return fallback;
  }
  set(key, value) {
    if (value === null || typeof value === "undefined") {
      this.delete(key);
      return value;
    }
    this.data[key] = value;
    return this.data[key];
  }
  delete(key) {
    const value = this.get(key);
    if (key in this.data) {
      delete this.data[key];
    }
    return value;
  }
};

// javascripts/t2r/i18n.ts
function translate(key, vars = {}) {
  if (typeof T2R_TRANSLATIONS[key] === "undefined") {
    const lang = $("html").attr("lang") || "??";
    return `translation missing: ${lang}.${key}`;
  }
  let result = T2R_TRANSLATIONS[key];
  for (const name in vars) {
    result = result.replace("@" + name, vars[name]);
  }
  return result;
}

// javascripts/t2r/datetime.ts
var DateTime = class _DateTime {
  constructor(date = void 0) {
    this.date = date || /* @__PURE__ */ new Date();
  }
  /**
   * Format date as YYYY-MM-DD.
   *
   * @param {Date} date
   *   A date.
   *
   * @returns {String}
   *   HTML-friendly date, e.g. 2021-02-28.
   */
  toHTMLDateString() {
    const yyyy = this.date.getFullYear();
    const mm = (this.date.getMonth() + 1).toString().padStart(2, "0");
    const dd = this.date.getDate().toString().padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  }
  /**
   * Format date in ISO format.
   *
   * Example: 2021-08-28T10:32:43.144Z
   *
   * @param zeroTime
   *   Whether time should be set to 00:00:00.
   */
  toISOString(zeroTime = false) {
    if (!zeroTime) {
      return this.date.toISOString();
    }
    return this.date.toISOString().split("T")[0] + "T00:00:00.000Z";
  }
  /**
   * Creates an instance from a date string.
   *
   * @param {string} date
   *   The string to parse as a date.
   *
   * @returns {DateTime|undefined}
   *   The date as an object.
   */
  static fromString(date) {
    const dateParts = date.split(/[^\d]/).map((part) => {
      return parseInt(part);
    });
    if (dateParts.length < 3) {
      throw new Error(`Invalid date: ${date}`);
    }
    for (let i = 3; i <= 6; i++) {
      if (typeof dateParts[i] === "undefined") {
        dateParts[i] = 0;
      }
    }
    for (let i = 1; i <= 6; i++) {
      if (isNaN(dateParts[i])) throw new Error(`Invalid date: ${date}`);
    }
    if (dateParts[1] < 1 || dateParts[1] > 12) {
      throw new Error(`Invalid date: ${date}`);
    }
    try {
      return new _DateTime(new Date(
        dateParts[0],
        dateParts[1] - 1,
        dateParts[2],
        dateParts[3],
        dateParts[4],
        dateParts[5],
        dateParts[6]
      ));
    } catch (e) {
      console.error("Invalid date", date);
      throw new Error(`Invalid date: ${date}`);
    }
  }
};
var Duration = class _Duration {
  /**
   * Creates a Duration object.
   *
   * @param duration [Optional] A duration.
   *
   * @example d = Duration(90)
   * @example d = Duration('90')
   * @example d = Duration('1:30')
   */
  constructor(duration = 0) {
    this._seconds = 0;
    duration = duration || 0;
    if ("number" === typeof duration) {
      this.seconds = duration;
      return;
    }
    if (duration.match(/^\d+$/)) {
      this.seconds = parseInt(duration);
      return;
    }
    try {
      this.setHHMM(duration);
    } catch (e) {
      throw new Error(`"${duration}" is not a number or an hh:mm string.`);
    }
  }
  get hours() {
    return Math.floor(this._seconds / 3600);
  }
  get minutes() {
    return Math.floor(this._seconds / 60);
  }
  get seconds() {
    return this._seconds;
  }
  set seconds(value) {
    if (value < 0) {
      throw new Error(`Value cannot be negative: ${value}`);
    }
    this._seconds = value;
  }
  /**
   * Sets duration from hours and minutes.
   *
   * Supported formats:
   *   - 2 = 2h 00m
   *   - 2:30 = 2h 30m
   *   - :5 = 0h 5m
   *   - :30 = 0h 30m
   *   - 2.50 = 2h 30m
   *   - .5 = 0h 30m
   *
   * @param {string} hhmm
   */
  setHHMM(hhmm) {
    let parts = [];
    let pattern;
    let hh;
    let mm;
    const error2 = `Invalid hh:mm format: ${hhmm}`;
    pattern = /^(\d{0,2})$/;
    if (hhmm.match(pattern)) {
      const matches = hhmm.match(pattern);
      hh = parseInt(matches.pop());
      this.seconds = hh * 60 * 60;
      return;
    }
    pattern = /^(\d{0,2}):(\d{0,2})$/;
    if (hhmm.match(pattern)) {
      const matches = hhmm.match(pattern);
      parts = matches.slice(-2);
      mm = parseInt(parts.pop() || "0");
      hh = parseInt(parts.pop() || "0");
      if (mm > 59) throw new Error(error2);
      this.seconds = hh * 60 * 60 + mm * 60;
      return;
    }
    pattern = /^(\d{0,2})\.(\d{1,2})$/;
    if (hhmm.match(pattern)) {
      const matches = hhmm.match(pattern);
      parts = matches.slice(-2);
      hh = parseInt(parts[0] || "0");
      hh = Math.round(hh);
      mm = parseInt(parts[1] || "0");
      mm = 60 * mm / Math.pow(10, parts[1].length);
      this.seconds = hh * 60 * 60 + mm * 60;
      return;
    }
    throw new Error(error2);
  }
  /**
   * Gets the duration as hours and minutes.
   *
   * @return string
   *   Time in hh:mm format.
   */
  asHHMM() {
    const hh = this.hours.toString().padStart(2, "0");
    const mm = (this.minutes % 60).toString().padStart(2, "0");
    return `${hh}:${mm}`;
  }
  /**
   * Gets the duration as hours in decimals.
   *
   * @return string
   *   Time in hours (decimal). Ex: 1.5 for 1 hr 30 min.
   */
  asDecimal() {
    const hours = this.minutes / 60;
    const output = hours.toFixed(3);
    return output.substr(0, output.length - 1);
  }
  add(other) {
    this.seconds = this.seconds + other.seconds;
  }
  sub(other) {
    this.seconds = Math.max(this.seconds - other.seconds, 0);
  }
  /**
   * Rounds to the nearest minutes.
   *
   * @param {*} minutes
   *   Number of minutes to round to. Ex: 5, 10 or 15.
   * @param {DurationRoundingMethod} method
   *   Rounding logic.
   */
  roundTo(minutes, method) {
    if (0 === minutes) return;
    const seconds = minutes * 60;
    const correction = this.seconds % seconds;
    if (correction === 0) return;
    switch (method) {
      case "R" /* Regular */:
        if (correction >= seconds / 2) {
          this.roundTo(minutes, "U" /* Up */);
        } else {
          this.roundTo(minutes, "D" /* Down */);
        }
        break;
      case "U" /* Up */:
        this.add(new _Duration(seconds - correction));
        break;
      case "D" /* Down */:
        this.sub(new _Duration(correction));
        break;
      default:
        throw new Error("Invalid rounding method.");
    }
  }
};

// javascripts/t2r/flash.ts
function message(text, type = "notice" /* Notice */) {
  const html = text.trim();
  const normalized = $("<div />").html(html).html();
  const isShown = $(`#content > .flash.t2r.${type}`).toArray().some((el) => el.innerHTML === normalized);
  if (isShown) return;
  $("#content").prepend(`<div class="flash t2r ${type}">${html}</div>`);
}
function error(text) {
  message(text, "error" /* Error */);
}
function clear() {
  $(".t2r.flash").remove();
}

// javascripts/t2r/utils.ts
function htmlEntityEncode(str) {
  return $("<div />").text(str).text().replace(/"/g, "&quot;").replace(/'/g, "&apos;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function getDateFromLocationHash() {
  const matches = window.location.hash.match(/^#?([\d]{4}-[\d]{2}-[\d]{2})$/);
  if (!matches) return;
  const match = matches.pop();
  try {
    return DateTime.fromString(match).toHTMLDateString();
  } catch (e) {
    console.debug("Date not detected in URL fragment");
  }
}
var EventManager = class {
  constructor() {
    this.listeners = {};
  }
  on(eventName, callback) {
    if (typeof this.listeners[eventName] === "undefined") {
      this.listeners[eventName] = [];
    }
    this.listeners[eventName].push(callback);
  }
  trigger(eventName) {
    if (typeof this.listeners[eventName] === "undefined") return;
    for (const listener of this.listeners[eventName]) {
      listener();
    }
  }
};

// javascripts/t2r/request.ts
function getRequestErrorMessage(xhr) {
  const errors = xhr && xhr.responseJSON ? xhr.responseJSON.errors : void 0;
  const messages = (Array.isArray(errors) ? errors : [errors]).filter((e) => typeof e === "string").map((e) => e.trim()).filter((e) => e.length > 0 && e.length <= 200);
  return messages.length > 0 ? messages.join(" ") : null;
}
var RequestQueue = class {
  constructor() {
    this._items = [];
    this._requestInProgress = false;
  }
  /**
   * Number of requests currently in the queue.
   */
  get length() {
    return this._items.length;
  }
  /**
   * Adds an AJAX request to the execution queue.
   *
   * Requests be executed one after the other until all items in the queue have
   * been processed.
   */
  addItem(opts) {
    this._items.push(opts);
    this.processItem();
  }
  /**
   * Processes the next request.
   */
  processItem() {
    if (this.length === 0 || this._requestInProgress) return;
    this._requestInProgress = true;
    const that = this;
    const opts = this._items.shift();
    if (opts === void 0) {
      return;
    }
    console.debug("Processing AJAX queue (" + this.length + " remaining).", opts);
    const originalCallback = opts.complete;
    opts.complete = function(xhr, status) {
      if (typeof originalCallback !== "undefined") {
        originalCallback.call(this, xhr, status);
      }
      that._requestInProgress = false;
      that.processItem();
    };
    $.ajax(opts);
  }
};

// javascripts/t2r/services.ts
var RedmineAPIService = class {
  constructor(apiKey) {
    this._baseUrl = window.location.origin;
    this._apiKey = apiKey;
    this._cache = new TemporaryStorage();
    this.requestQueue = new RequestQueue();
  }
  /**
   * Sends an AJAX request to Redmine with the given options.
   *
   * Automatically injects auth headers.
   *
   * @param opts
   *   Request options.
   */
  request(opts) {
    if (!opts.url) throw new Error("Missing required parameter: url");
    if (opts.url.match(/^\//)) {
      opts.url = this._baseUrl + opts.url;
    }
    opts.headers = opts.headers || {};
    opts.headers["X-Redmine-API-Key"] = this._apiKey;
    opts.timeout = opts.timeout || 3e3;
    this.requestQueue.addItem(opts);
  }
  handleRequestSuccess(type, data) {
    console.debug(`Request succeeded: ${type}`, data);
  }
  handleRequestError(type, xhr) {
    const message2 = getRequestErrorMessage(xhr);
    error(message2 ? htmlEntityEncode(message2) : translate("t2r.error.ajax_load"));
    console.error(`Request failed: ${type}`, message2);
  }
  /**
   * Fetches Redmine time entries.
   *
   * @param {object} params
   *   Query parameters.
   * @param {function} callback
   *   Receives time entries or null.
   */
  getTimeEntries(params, callback) {
    const that = this;
    this.request({
      async: true,
      method: "get",
      url: "/toggl2redmine/redmine/time_entries",
      data: {
        from: params.from.toISOString(true),
        till: params.till.toISOString(true)
      },
      success: function(data) {
        if (typeof data.time_entries === "undefined") {
          that.handleRequestError("Redmine time entries");
          callback(null);
          return;
        }
        that.handleRequestSuccess("Redmine time entries", data);
        const time_entries = data.time_entries.map((entry) => {
          entry.duration = new Duration(
            Math.floor(parseFloat(entry.hours) * 3600)
          );
          return entry;
        });
        callback(time_entries);
      },
      error: (xhr) => {
        that.handleRequestError("Redmine time entries", xhr);
        callback(null);
      }
    });
  }
  /**
   * Fetches and caches time entry activities.
   *
   * @param callback
   *   function (activities, null) {}
   */
  getTimeEntryActivities(callback) {
    const activities = this._cache.get("redmine.activities");
    if (activities) {
      callback(activities);
      return;
    }
    const that = this;
    this.request({
      url: "/enumerations/time_entry_activities.json",
      success: (data) => {
        that.handleRequestSuccess("Time entry activities", data);
        that._cache.set("redmine.activities", data.time_entry_activities);
        callback(data.time_entry_activities);
      },
      error: (xhr) => {
        that.handleRequestError("Time entry activities", xhr);
        callback(null);
      }
    });
  }
  /**
   * Fetches the last date on which time entries were found for the current user.
   *
   * Time entries for future dates are ignored.
   *
   * @param {GetLastExportDateCallback} callback
   *   Receives a Date object or null.
   */
  getLastImportDate(callback) {
    const opts = {};
    opts.url = "/time_entries.json";
    opts.data = {
      user_id: "me",
      limit: 1,
      // Ignore entries made in the future.
      to: new DateTime().toHTMLDateString()
    };
    const that = this;
    opts.success = (data) => {
      this.handleRequestSuccess("Last import date", data);
      if (data.time_entries.length === 0) {
        callback(null);
        return;
      }
      const lastTimeEntry = data.time_entries.pop();
      const lastImportDate = DateTime.fromString(`${lastTimeEntry.spent_on} 00:00:00`);
      callback(lastImportDate);
    };
    opts.error = (xhr) => {
      that.handleRequestError("Last import date", xhr);
      callback(null);
    };
    this.request(opts);
  }
  /**
   * Fetches Toggl time entries.
   *
   * @param {object} params
   *   Query parameters.
   * @param {function} callback
   *   Receives Toggl time entry groups or null.
   */
  getTogglTimeEntries(params, callback) {
    const data = {
      from: params.from.toISOString(),
      till: params.till.toISOString(),
      workspace_id: params.workspaceId || null
    };
    this.request({
      url: "/toggl2redmine/toggl/time_entries",
      data,
      success: (time_entries) => {
        this.handleRequestSuccess("Toggl time entries", time_entries);
        callback(time_entries);
      },
      error: (xhr) => {
        this.handleRequestError("Toggl time entries", xhr);
        callback({});
      }
    });
  }
  /**
   * Fetches and caches Toggl workspaces.
   *
   * @param {function} callback
   *   Receives workspaces or null.
   */
  getTogglWorkspaces(callback) {
    const workspaces = this._cache.get("toggl.workspaces");
    if (workspaces) {
      callback(workspaces);
      return;
    }
    const that = this;
    this.request({
      url: "/toggl2redmine/toggl/workspaces",
      success: (workspaces2) => {
        that.handleRequestSuccess("Toggl workspaces", workspaces2);
        that._cache.set("toggl.workspaces", workspaces2);
        callback(workspaces2);
      },
      error: (xhr) => {
        that.handleRequestError("Toggl workspaces", xhr);
        callback(null);
      }
    });
  }
  /**
   * Attempts to create a Time Entry on Redmine.
   *
   * @param {PostTimeEntryParams} params
   *   Time entry data.
   * @param {PostTimeEntryCallback} callback
   *   Receives an array of error messages, which is empty on success.
   */
  postTimeEntry(params, callback) {
    const that = this;
    this.request({
      async: true,
      url: "/toggl2redmine/import",
      method: "post",
      data: JSON.stringify(params),
      contentType: "application/json",
      success: (data) => {
        that.handleRequestSuccess("Time entry import", data);
        callback([]);
      },
      error: function(xhr) {
        that.handleRequestError("Time entry import", xhr);
        let errors;
        try {
          const oResponse = JSON.parse(xhr.responseText);
          errors = typeof oResponse.errors === "undefined" ? ["Unknown error"] : oResponse.errors;
        } catch (e) {
          errors = ["The server returned an unexpected response"];
        }
        callback(errors);
      }
    });
  }
};

// javascripts/t2r/widgets.ts
var redmineService = new RedmineAPIService(T2R_REDMINE_API_KEY);
function buildDropdownFromDictionary(data) {
  const $el = $("<select />");
  const placeholder = data.placeholder || null;
  const attributes = data.attributes || null;
  if (placeholder) {
    $el.append(`<option value="">${placeholder}</option>`);
  }
  if (attributes) {
    $el.attr(attributes);
  }
  for (const value in data.options) {
    const label = data.options[value];
    $el.append(`<option value="${value}">${label}</option>`);
  }
  return $el;
}
function buildDropdownFromRecords(data) {
  const options = {};
  for (const record of data.records) {
    options[record.id.toString()] = record.name;
  }
  return buildDropdownFromDictionary({
    options,
    attributes: data.attributes,
    placeholder: data.placeholder
  });
}
function initialize(el = document.body) {
  $(el).find("[data-t2r-widget]").each(function() {
    const widgetList = this.getAttribute("data-t2r-widget");
    if (!widgetList) return;
    for (const widget of widgetList.split(" ")) {
      const flag = `Widget${widget}Ready`;
      if (this.dataset[flag] == "true") {
        continue;
      }
      let initializer;
      switch (widget) {
        case "Tooltip":
          initializer = initTooltip;
          break;
        case "TogglRow":
          initializer = initTogglRow;
          break;
        case "DurationInput":
          initializer = initDurationInput;
          break;
        case "DurationRoundingMethodDropdown":
          initializer = initDurationRoundingMethodDropdown;
          break;
        case "RedmineActivityDropdown":
          initializer = initRedmineActivityDropdown;
          break;
        case "TogglWorkspaceDropdown":
          initializer = initTogglWorkspaceDropdown;
          break;
        default:
          throw new Error(`Unrecognized widget: ${widget}`);
      }
      this.dataset[flag] = "true";
      this.classList.add(`t2r-widget-${widget}`);
      initializer(this);
    }
  });
}
function initTooltip(el) {
  $(el).tooltip();
}
function initTogglRow(el) {
  const $el = $(el);
  $el.find(".cb-import").on("change", function() {
    const $checkbox = $(this);
    const $tr = $checkbox.closest("tr");
    if ($checkbox.is(":checked")) {
      $tr.find(":input").not(".cb-import").removeAttr("disabled").attr("required", "required");
    } else {
      $tr.find(":input").not(".cb-import").removeAttr("required").attr("disabled", "disabled");
    }
  }).trigger("change");
  $el.find(":input").tooltip();
}
function initDurationInput(el) {
  const input = el;
  const $el = $(el);
  $el.on("input", function() {
    const val = $el.val();
    try {
      new Duration(val);
      input.setCustomValidity("");
    } catch (e) {
      input.setCustomValidity(e.message);
    }
  }).on("keyup", function(e) {
    const $input = $(this);
    const dur = new Duration();
    try {
      dur.setHHMM($input.val());
    } catch (e2) {
      return;
    }
    const mm = dur.minutes % 60;
    const step = e.shiftKey ? 15 : 5;
    let delta = 0;
    if (e.key === "ArrowUp") {
      delta = step - mm % step;
      dur.add(new Duration(delta * 60));
    } else if (e.key === "ArrowDown") {
      delta = mm % step || step;
      dur.sub(new Duration(delta * 60));
    } else {
      return;
    }
    $(this).val(dur.asHHMM()).trigger("input").trigger("select");
  }).on("change", function() {
    const $input = $(this);
    const value = $input.val();
    const dur = new Duration();
    try {
      dur.setHHMM(value);
    } catch (e) {
      console.debug(`Could not understand time: ${value}`);
    }
    $input.val(dur.asHHMM());
  });
}
function initDurationRoundingMethodDropdown(el) {
  const $el = $(el);
  const options = {};
  options["R" /* Regular */] = "Round off";
  options["U" /* Up */] = "Round up";
  options["D" /* Down */] = "Round down";
  const $select = buildDropdownFromDictionary({
    placeholder: "Don't round",
    options
  });
  $el.append($select.find("option"));
}
function initRedmineActivityDropdown(el) {
  const $el = $(el);
  redmineService.getTimeEntryActivities((activities) => {
    if (activities === null) return;
    const $select = buildDropdownFromRecords({
      placeholder: $el.data("placeholder"),
      records: activities
    });
    $el.append($select.find("option")).val("");
    const value = $el.data("selected") || "";
    $el.val(value).removeData("selected");
  });
}
function initTogglWorkspaceDropdown(el) {
  const $el = $(el);
  redmineService.getTogglWorkspaces((workspaces) => {
    if (workspaces === null) return;
    const $select = buildDropdownFromRecords({
      placeholder: $el.data("placeholder"),
      records: workspaces
    });
    $el.append($select.find("option"));
    const value = $el.data("selected");
    $el.val(value != null ? value : "").data("selected", null);
  });
}

// javascripts/t2r/renderers.ts
function renderRedmineProjectLabel(project) {
  const classes = ["project"];
  if (project.status != 1) {
    classes.push("closed");
  }
  return '<a href="' + project.path + '" class="' + classes.join(" ") + '" target="_blank"><strong>' + htmlEntityEncode(project.name) + "</strong></a>";
}
function renderRedmineProjectStubLabel() {
  return '<span class="project"><strong>-</strong></span>';
}
function renderRedmineIssueLabel(issue) {
  const classes = ["issue"];
  if (issue.is_closed) {
    classes.push("closed");
  }
  return '<a href="' + issue.path + '" class="' + classes.join(" ") + '" target="_blank">' + htmlEntityEncode(issue ? issue.tracker.name : "-") + htmlEntityEncode(issue ? " #" + issue.id : "") + htmlEntityEncode(issue.subject ? ": " + issue.subject : "") + "</a>";
}
function renderRedmineIssueStubLabel(issueId) {
  if (!issueId) {
    return "Unknown";
  }
  return "#" + issueId.toString() + ": -";
}
function renderTogglRow(data) {
  const issue = data.issue;
  const issueLabel = issue ? renderRedmineIssueLabel(issue) : renderRedmineIssueStubLabel(data.issue_id);
  const project = data.project || null;
  const projectLabel = project ? renderRedmineProjectLabel(project) : renderRedmineProjectStubLabel();
  const oDuration = data.duration;
  const rDuration = data.roundedDuration;
  const markup = '<tr data-t2r-widget="TogglRow"><td class="checkbox"><input class="cb-import" type="checkbox" value="1" title="Check this box if you want to import this entry." /></td><td class="status"></td><td class="issue"><input data-property="issue_id" type="hidden" data-value="' + htmlEntityEncode(issue ? issue.id.toString() : "") + '" value="' + htmlEntityEncode(issue ? issue.id.toString() : "") + '" />' + projectLabel + "<br />" + issueLabel + '</td><td class="comments"><input data-property="comments" type="text" value="' + htmlEntityEncode(data.comments) + '" maxlength="255" /></td><td class="activity"><select data-property="activity_id" required="required" data-placeholder="-" data-t2r-widget="RedmineActivityDropdown"></select></td><td class="hours"><input data-property="hours" required="required" data-t2r-widget="DurationInput" type="text" title="Value as on Toggl is ' + oDuration.asHHMM() + '." value="' + rDuration.asHHMM() + '" size="6" maxlength="5" /></td></tr>';
  const $tr = $(markup);
  $tr.data("t2r.entry", data);
  let statusLabel = null;
  switch (data.status) {
    case "pending":
      if (data.errors.length > 0) {
        $tr.addClass("t2r-error");
        $tr.find(":input").attr("disabled", "disabled");
        statusLabel = renderImportStatusLabel("Invalid", data.errors.join("\n"), "error");
      }
      break;
    case "imported":
      $tr.find(".cb-import").removeAttr("checked");
      $tr.addClass("t2r-success");
      $tr.find(":input").attr("disabled", "disabled");
      statusLabel = renderImportStatusLabel("Imported");
      break;
    case "running":
      $tr.addClass("t2r-running");
      $tr.find(":input").attr("disabled", "disabled");
      statusLabel = renderImportStatusLabel(
        "Running",
        "The timer is still running on Toggl.",
        "error"
      );
      break;
    default:
      throw new Error(`Unrecognized status: ${data.status}.`);
  }
  if (statusLabel) {
    $tr.find("td.status").html(statusLabel);
  }
  return $tr;
}
function renderRedmineRow(data) {
  const issue = data.issue;
  const issueLabel = renderRedmineIssueLabel(issue);
  const project = data.project;
  const projectLabel = renderRedmineProjectLabel(project);
  const oDuration = data.duration;
  oDuration.roundTo(1, "U" /* Up */);
  const markup = '<tr id="time-entry-' + data.id + '"  class="time-entry hascontextmenu"><td class="subject">' + projectLabel + "<br />" + issueLabel + '<input type="checkbox" name="ids[]" value="' + data.id + '" hidden /></td><td class="comments">' + htmlEntityEncode(data.comments) + '</td><td class="activity">' + htmlEntityEncode(data.activity.name) + '</td><td class="hours">' + oDuration.asHHMM() + '</td><td class="buttons">' + T2R_BUTTON_ACTIONS + "</td></tr>";
  const $tr = $(markup);
  $tr.find(".js-contextmenu").on("click", contextMenuRightClick);
  return $tr;
}
function renderImportStatusLabel(label, description = null, icon = "checked") {
  const el = document.createElement("span");
  el.dataset.t2rWidget = "Tooltip";
  el.classList.add("icon", `icon-${icon}`);
  if (description) {
    el.setAttribute("title", description);
  }
  el.appendChild(renderIcon(STATUS_ICONS[icon] || icon));
  const text = document.createElement("span");
  text.classList.add("icon-label");
  text.textContent = label;
  el.appendChild(text);
  return el;
}
var STATUS_ICONS = {
  checked: "checked",
  error: "warning"
};
function renderIcon(name) {
  const svgNs = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNs, "svg");
  svg.classList.add("s18", "icon-svg");
  svg.setAttribute("aria-hidden", "true");
  const use = document.createElementNS(svgNs, "use");
  use.setAttribute("href", `${T2R_ICON_SPRITE}#icon--${name}`);
  svg.appendChild(use);
  return svg;
}

// javascripts/t2r.ts
var ImportForm = class {
  constructor(element, filterForm, redmineAPI, redmineReport, togglReport) {
    const that = this;
    this.element = $(element);
    this.importButton = this.element.find("#btn-import");
    this.filterForm = filterForm;
    this.redmineAPI = redmineAPI;
    this.redmineReport = redmineReport;
    this.togglReport = togglReport;
    this.filterForm.eventManager.on("preSubmit", function() {
      that.disable();
    });
    this.filterForm.eventManager.on("postSubmit", function() {
      that.enable();
    });
    this.element.on("submit", () => {
      that.onSubmit();
      return false;
    });
  }
  onSubmit() {
    const that = this;
    const filterFormValues = this.filterForm.getValues();
    if (!confirm(translate("t2r.import_confirmation"))) {
      return;
    }
    this.disable();
    clear();
    if (this.togglReport.element.find("tbody input.cb-import").filter(":checked").length === 0) {
      error(translate("t2r.error.no_entries_selected"));
      this.enable();
      return;
    }
    console.info("Sending time entries to Redmine.");
    this.togglReport.element.find("tbody tr").each(function() {
      const $tr = $(this);
      if (!$tr.find("input.cb-import").prop("checked")) {
        return;
      }
      const timeEntry = {
        spent_on: filterFormValues["date"],
        issue_id: parseInt($tr.find('[data-property="issue_id"]').val()),
        comments: $tr.find('[data-property="comments"]').val(),
        activity_id: parseInt($tr.find('[data-property="activity_id"]').val()),
        hours: "0.00"
      };
      const dur = new Duration();
      try {
        dur.setHHMM($tr.find('[data-property="hours"]').val());
        timeEntry.hours = dur.asDecimal();
      } catch (e) {
        console.warn("Entry ignored: Invalid duration.", timeEntry);
        return;
      }
      if (dur.seconds < 30) {
        console.warn("Entry ignored: Duration is less than 30 seconds.", timeEntry);
        return;
      }
      that.redmineAPI.postTimeEntry({
        time_entry: timeEntry,
        toggl_ids: $tr.data("t2r.entry").ids
      }, (errors) => {
        if (that.redmineAPI.requestQueue.length === 0) {
          that.enable();
          that.redmineReport.update();
        }
        if (errors.length !== 0) {
          $tr.addClass("t2r-error");
          const statusLabel2 = renderImportStatusLabel("Failed", errors.join("\n"), "error");
          $tr.find("td.status").html(statusLabel2);
          return;
        }
        $tr.addClass("t2r-success");
        $tr.find(":input").attr("disabled", "disabled");
        $tr.find("input.cb-import").removeAttr("checked");
        const statusLabel = renderImportStatusLabel("Imported");
        $tr.find("td.status").html(statusLabel);
      });
    });
  }
  /**
   * Disables form submission.
   */
  disable() {
    this.importButton.attr("disabled", "disabled");
  }
  /**
   * Enables form submission.
   */
  enable() {
    this.importButton.removeAttr("disabled");
  }
};
var FilterForm = class {
  constructor(element, localStorage) {
    const that = this;
    this.element = $(element);
    this.localStorage = localStorage;
    this.eventManager = new EventManager();
    this.element.find("#btn-apply-filters").on("click", () => {
      return that.onSubmit();
    });
    this.element.find("#btn-reset-filters").on("click", () => {
      that.reset();
      return false;
    });
    this.element.find("#rounding-method").on("change", () => {
      that.toggleRoundingValue();
    });
    this.element.on("submit", (e) => {
      e.preventDefault();
      return that.onSubmit();
    });
  }
  getDefaults() {
    const values = {};
    values["date"] = new DateTime().toHTMLDateString();
    const workspaceId = this.localStorage.get("toggl-workspace-id");
    if (workspaceId) {
      values["toggl-workspace-id"] = parseInt(workspaceId);
    }
    const defaultActivityId = this.localStorage.get("default-activity-id");
    if (defaultActivityId) {
      values["default-activity-id"] = parseInt(defaultActivityId);
    }
    const roundingValue = this.localStorage.get("rounding-value") || "0";
    values["rounding-value"] = parseInt(roundingValue);
    const roundingMethod = this.localStorage.get("rounding-method");
    if (roundingMethod) {
      values["rounding-method"] = roundingMethod;
    }
    return values;
  }
  getValues() {
    const values = {};
    const $defaultActivityId = $("select#default-activity-id");
    const defaultActivityId = $defaultActivityId.val() || $defaultActivityId.data("selected");
    if (defaultActivityId) {
      values["default-activity-id"] = parseInt(defaultActivityId);
    }
    const $togglWorkspaceId = $("select#toggl-workspace-id");
    const togglWorkspaceId = $togglWorkspaceId.val() || $togglWorkspaceId.data("selected");
    if (togglWorkspaceId) {
      values["toggl-workspace-id"] = togglWorkspaceId;
    }
    const sRoundingValue = $("input#rounding-value").val();
    const nRoundingValue = parseInt(sRoundingValue);
    if (sRoundingValue && !isNaN(nRoundingValue)) {
      values["rounding-value"] = parseInt(sRoundingValue);
    }
    const roundingMethod = $("select#rounding-method").val();
    if (roundingMethod) {
      values["rounding-method"] = roundingMethod;
    }
    const sDate = $("#date").val();
    try {
      DateTime.fromString(sDate);
      values["date"] = sDate;
    } catch (e) {
      console.error(e);
    }
    return values;
  }
  setValues(values) {
    this.element.find(":input").each(function() {
      const $field = $(this);
      const name = $field.attr("name");
      if (!name) return;
      switch (name) {
        case "date":
          if (!values["date"]) return;
          $field.val(values["date"]);
          break;
        case "default-activity-id":
          if (!values["default-activity-id"]) return;
          $field.data("selected", values["default-activity-id"]).val(values["default-activity-id"]);
          break;
        case "toggl-workspace-id":
          if (!values["toggl-workspace-id"]) return;
          $field.data("selected", values["toggl-workspace-id"]).val(values["toggl-workspace-id"]);
          break;
        case "rounding-method":
          if (!values["rounding-method"]) return;
          $field.val(values["rounding-method"]);
          break;
        case "rounding-value":
          if (!values["rounding-value"]) return;
          $field.val(values["rounding-value"]);
          break;
        default:
          throw new Error(`Unexpected field: ${name}`);
      }
    });
    this.toggleRoundingValue();
  }
  /**
   * Shows the rounding value only when a rounding method is chosen.
   */
  toggleRoundingValue() {
    const method = this.element.find("#rounding-method").val();
    this.element.find(".rounding-text, #rounding-value").prop("hidden", !method);
  }
  reset(values = {}) {
    const defaults = this.getDefaults();
    if (!values["date"]) {
      values["date"] = defaults["date"];
    }
    if (!values["default-activity-id"]) {
      values["default-activity-id"] = defaults["default-activity-id"];
    }
    if (!values["toggl-workspace-id"]) {
      values["toggl-workspace-id"] = defaults["toggl-workspace-id"];
    }
    if (!values["rounding-method"]) {
      values["rounding-method"] = defaults["rounding-method"];
    }
    if (!values["rounding-value"]) {
      values["rounding-value"] = defaults["rounding-value"];
    }
    this.element.find(":input").val("");
    this.setValues(values);
    this.onSubmit();
  }
  onSubmit() {
    this.eventManager.trigger("preSubmit");
    const values = this.getValues();
    if (!values["date"]) {
      this.element.find("#date").trigger("focus");
      return false;
    }
    const oDate = DateTime.fromString(values["date"]);
    if (!oDate) {
      error(translate("t2r.error.date_invalid"));
      this.element.find("#date").trigger("focus");
      return false;
    }
    this.localStorage.set("default-activity-id", values["default-activity-id"]);
    this.localStorage.set("toggl-workspace-id", values["toggl-workspace-id"]);
    this.localStorage.set("rounding-value", values["rounding-value"]);
    this.localStorage.set("rounding-method", values["rounding-method"]);
    console.info("Filter updated", values);
    window.location.hash = oDate.toHTMLDateString();
    $("h2 .date").html("(" + oDate.date.toLocaleDateString() + ")");
    this.eventManager.trigger("postSubmit");
    return false;
  }
};
var RedmineReport = class {
  constructor(element, filterForm, redmineAPI) {
    const that = this;
    this.element = $(element);
    this.lastImported = $("#last-imported");
    this.filterForm = filterForm;
    this.redmineAPI = redmineAPI;
    this.filterForm.eventManager.on("postSubmit", function() {
      that.update();
    });
  }
  update() {
    const that = this;
    this.showLoader();
    this.makeEmpty();
    const sDate = this.filterForm.getValues()["date"];
    const oDate = DateTime.fromString(sDate);
    this.updateLink(oDate);
    this.updateLastImportDate();
    const query = { from: oDate, till: oDate };
    this.redmineAPI.getTimeEntries(query, (entries) => {
      if (entries === null) {
        entries = [];
      }
      if (entries.length === 0) {
        that.showEmptyMessage();
      }
      for (const time_entry of entries) {
        const markup = renderRedmineRow(time_entry);
        that.element.find("tbody").append(markup);
      }
      that.updateTotal();
      that.hideLoader();
    });
  }
  /**
   * Updates the link to the Redmine report page.
   *
   * @param date
   *   Report date.
   */
  updateLink(date) {
    const url = `/time_entries?utf8=\u2713&set_filter=1&sort=spent_on:desc&f[]=spent_on&op[spent_on]=%3D&v[spent_on][]=[${date.toHTMLDateString()}]&f[]=user_id&op[user_id]=%3D&v[user_id][]=me&c[]=project&c[]=spent_on&c[]=user&c[]=activity&c[]=issue&c[]=comments&c[]=hours&group_by=spent_on&t[]=hours&t[]=`;
    $("#redmine-report-link").attr("href", url);
  }
  updateTotal() {
    const total = new Duration();
    this.element.find("tbody tr .hours").each(function() {
      const hours = $(this).text().trim();
      if (hours.length > 0) {
        total.add(new Duration(hours));
      }
    });
    this.element.find('[data-property="total-hours"]').html(total.asHHMM());
  }
  /**
   * Updates the date of the latest time entry on Redmine.
   */
  updateLastImportDate() {
    const that = this;
    this.lastImported.html("&nbsp;").addClass("t2r-loading");
    this.redmineAPI.getLastImportDate((lastImportDate) => {
      const sDate = lastImportDate ? lastImportDate.date.toLocaleDateString() : "Unknown";
      that.lastImported.text(sDate).removeClass("t2r-loading");
    });
  }
  showEmptyMessage() {
    const colspan = this.element.find("thead tr:first th").length;
    const message2 = translate("t2r.error.list_empty");
    const markup = `<tr><td colspan="${colspan}">${message2}</td></tr>`;
    this.element.find("tbody").html(markup);
  }
  makeEmpty() {
    this.element.find("tbody").html("");
  }
  showLoader() {
    this.element.addClass("t2r-loading");
  }
  hideLoader() {
    this.element.removeClass("t2r-loading");
  }
};
var TogglReport = class {
  constructor(element, filterForm, redmineAPI) {
    const that = this;
    this.element = $(element);
    this.checkAll = this.element.find("input.check-all");
    this.filterForm = filterForm;
    this.redmineAPI = redmineAPI;
    this.filterForm.eventManager.on("postSubmit", function() {
      that.update();
    });
    this.checkAll.on("change", () => {
      const checked = $(that.checkAll).prop("checked");
      that.element.find("tbody input.cb-import:enabled").prop("checked", checked).trigger("change");
    });
  }
  update() {
    const that = this;
    const filterFormValues = this.filterForm.getValues();
    this.showLoader();
    this.makeEmpty();
    const sDate = filterFormValues["date"];
    const oDate = DateTime.fromString(sDate);
    const workspaceId = filterFormValues["toggl-workspace-id"];
    this.updateLink(oDate, workspaceId);
    this.checkAll.prop("checked", false).attr("disabled", "disabled");
    const query = {
      from: DateTime.fromString(sDate + " 00:00:00"),
      till: DateTime.fromString(sDate + " 23:59:59"),
      workspaceId
    };
    this.redmineAPI.getTogglTimeEntries(query, (entries) => {
      let pendingEntriesExist = false;
      const roundingValue = filterFormValues["rounding-value"];
      const roundingMethod = filterFormValues["rounding-method"];
      for (const key in entries) {
        const entry = entries[key];
        entry.duration = new Duration(Math.max(0, entry.duration));
        entry.roundedDuration = new Duration(entry.duration.seconds);
        if (roundingMethod && roundingValue > 0) {
          entry.roundedDuration.roundTo(roundingValue, roundingMethod);
        } else {
          entry.roundedDuration.roundTo(1, "R" /* Regular */);
        }
        entries[key] = entry;
      }
      if (Object.keys(entries).length === 0) {
        this.showEmptyMessage();
      }
      for (const key in entries) {
        const entry = entries[key];
        if (entry.status === "running") {
          const $tr = renderTogglRow(entry);
          that.element.find("tbody").append($tr);
          delete entries[key];
        }
      }
      const sDefaultActivityId = filterFormValues["default-activity-id"] ? filterFormValues["default-activity-id"].toString() : "";
      for (const key in entries) {
        const entry = entries[key];
        if (entry.status === "pending" && entry.errors.length === 0) {
          const $tr = renderTogglRow(entry);
          that.element.find("tbody").append($tr);
          pendingEntriesExist = true;
          $tr.find("input[data-property=hours]").on("input change", () => {
            that.updateTotal();
          });
          $tr.find("select[data-property=activity_id]").attr("data-selected", sDefaultActivityId);
          $tr.find(".cb-import").on("change", () => {
            that.updateTotal();
          });
        }
      }
      for (const key in entries) {
        const entry = entries[key];
        if (entry.status === "pending" && entry.errors.length > 0) {
          const $tr = renderTogglRow(entry);
          that.element.find("tbody").append($tr);
        }
      }
      for (const key in entries) {
        const entry = entries[key];
        if (entry.status === "imported") {
          const $tr = renderTogglRow(entry);
          that.element.find("tbody").append($tr);
        }
      }
      that.updateTotal();
      initialize(that.element[0]);
      that.hideLoader();
      if (!pendingEntriesExist) {
        return;
      }
      that.checkAll.removeAttr("disabled");
      if (that.filterForm.element.has(":focus").length > 0) {
        that.checkAll.trigger("focus");
      }
    });
  }
  /**
   * Updates the link to the Toggl report page.
   *
   * @param date
   *   Report date.
   * @param workspaceId
   *   Toggl workspace ID.
   */
  updateLink(date, workspaceId) {
    workspaceId = workspaceId || 0;
    const url = `https://track.toggl.com/reports/summary/${workspaceId}/from/${date.toHTMLDateString()}/to/${date.toHTMLDateString()}`;
    $("#toggl-report-link").attr("href", url);
  }
  /**
   * Updates the total in the Redmine report footer.
   */
  updateTotal() {
    const total = new Duration();
    this.element.find("tbody tr").each(function() {
      const $tr = $(this);
      const dur = new Duration();
      if ($tr.hasClass("t2r-error")) {
        return;
      }
      if (!$tr.find(".cb-import").is(":checked")) {
        return;
      }
      const hours = $tr.find('[data-property="hours"]').val();
      try {
        dur.setHHMM(hours);
        total.add(dur);
      } catch (e) {
        console.error(e);
      }
    });
    this.element.find('[data-property="total-hours"]').html(total.asHHMM());
  }
  showEmptyMessage() {
    const colspan = this.element.find("thead tr:first th").length;
    const message2 = translate("t2r.error.list_empty");
    const markup = `<tr><td colspan="${colspan}">${message2}</td></tr>`;
    this.element.find("tbody").html(markup);
  }
  makeEmpty() {
    this.element.find("tbody").html("");
  }
  showLoader() {
    this.element.addClass("t2r-loading");
  }
  hideLoader() {
    this.element.removeClass("t2r-loading");
  }
};
var Application = class _Application {
  constructor(redmineAPI, localStorage = void 0, filterForm = void 0, redmineReport = void 0, togglReport = void 0, importForm = void 0) {
    this.redmineAPI = redmineAPI;
    this.localStorage = localStorage || new LocalStorage("toggl2redmine.");
    this.filterForm = filterForm || new FilterForm(
      document.getElementById("filter-form"),
      this.localStorage
    );
    this.redmineReport = redmineReport || new RedmineReport(
      document.getElementById("redmine-report"),
      this.filterForm,
      this.redmineAPI
    );
    this.togglReport = togglReport || new TogglReport(
      document.getElementById("toggl-report"),
      this.filterForm,
      this.redmineAPI
    );
    this.importForm = importForm || new ImportForm(
      document.getElementById("import-form"),
      this.filterForm,
      this.redmineAPI,
      this.redmineReport,
      this.togglReport
    );
  }
  static instance() {
    if (!_Application._instance) {
      _Application._instance = new _Application(
        new RedmineAPIService(T2R_REDMINE_API_KEY)
      );
    }
    return _Application._instance;
  }
  initialize() {
    this.filterForm.reset({ date: getDateFromLocationHash() });
  }
};
$(() => {
  initialize();
  Application.instance().initialize();
});
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vYXNzZXRzLnNyYy9qYXZhc2NyaXB0cy90MnIvc3RvcmFnZS50cyIsICIuLi8uLi9hc3NldHMuc3JjL2phdmFzY3JpcHRzL3Qyci9pMThuLnRzIiwgIi4uLy4uL2Fzc2V0cy5zcmMvamF2YXNjcmlwdHMvdDJyL2RhdGV0aW1lLnRzIiwgIi4uLy4uL2Fzc2V0cy5zcmMvamF2YXNjcmlwdHMvdDJyL2ZsYXNoLnRzIiwgIi4uLy4uL2Fzc2V0cy5zcmMvamF2YXNjcmlwdHMvdDJyL3V0aWxzLnRzIiwgIi4uLy4uL2Fzc2V0cy5zcmMvamF2YXNjcmlwdHMvdDJyL3JlcXVlc3QudHMiLCAiLi4vLi4vYXNzZXRzLnNyYy9qYXZhc2NyaXB0cy90MnIvc2VydmljZXMudHMiLCAiLi4vLi4vYXNzZXRzLnNyYy9qYXZhc2NyaXB0cy90MnIvd2lkZ2V0cy50cyIsICIuLi8uLi9hc3NldHMuc3JjL2phdmFzY3JpcHRzL3Qyci9yZW5kZXJlcnMudHMiLCAiLi4vLi4vYXNzZXRzLnNyYy9qYXZhc2NyaXB0cy90MnIudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8qIGVzbGludCBAdHlwZXNjcmlwdC1lc2xpbnQvbm8tZXhwbGljaXQtYW55OiAwICovXG5cbi8qKlxuICogV3JhcHBlciBhcm91bmQgdGhlIGJyb3dzZXIncyBsb2NhbCBzdG9yYWdlLlxuICovXG5leHBvcnQgY2xhc3MgTG9jYWxTdG9yYWdlIHtcbiAgcHJpdmF0ZSByZWFkb25seSBfcHJlZml4OiBzdHJpbmdcblxuICBjb25zdHJ1Y3RvcihwcmVmaXg6IHN0cmluZykge1xuICAgIHRoaXMuX3ByZWZpeCA9IHByZWZpeFxuXG4gICAgaWYgKHR5cGVvZiB3aW5kb3dbJ2xvY2FsU3RvcmFnZSddID09PSAndW5kZWZpbmVkJykge1xuICAgICAgdGhyb3cgbmV3IEVycm9yKFwiTWlzc2luZyBicm93c2VyIGZlYXR1cmU6IGxvY2FsU3RvcmFnZVwiKTtcbiAgICB9XG4gIH1cblxuICBnZXQgcHJlZml4KCk6IHN0cmluZyB7XG4gICAgcmV0dXJuIHRoaXMuX3ByZWZpeFxuICB9XG5cbiAgZ2V0PFR5cGU+KGtleTogc3RyaW5nLCBmYWxsYmFjazogVHlwZSB8IHVuZGVmaW5lZCA9IHVuZGVmaW5lZCk6IHN0cmluZyB8IFR5cGUgfCB1bmRlZmluZWQge1xuICAgIGNvbnN0IHZhbHVlID0gd2luZG93LmxvY2FsU3RvcmFnZS5nZXRJdGVtKHRoaXMucHJlZml4ICsga2V5KVxuICAgIGlmICh2YWx1ZSAhPT0gbnVsbCkge1xuICAgICAgcmV0dXJuIHZhbHVlXG4gICAgfVxuXG4gICAgcmV0dXJuIGZhbGxiYWNrXG4gIH1cblxuICBzZXQ8VHlwZT4oa2V5OiBzdHJpbmcsIHZhbHVlOiBUeXBlKTogVHlwZSB7XG4gICAgaWYgKHZhbHVlID09PSBudWxsIHx8IHR5cGVvZiB2YWx1ZSA9PT0gJ3VuZGVmaW5lZCcpIHtcbiAgICAgIHJldHVybiB0aGlzLmRlbGV0ZShrZXkpXG4gICAgfVxuXG4gICAgdHJ5IHtcbiAgICAgIHdpbmRvdy5sb2NhbFN0b3JhZ2Uuc2V0SXRlbSh0aGlzLnByZWZpeCArIGtleSwgKHZhbHVlIGFzIGFueSkudG9TdHJpbmcoKSlcbiAgICAgIHJldHVybiB2YWx1ZTtcbiAgICB9IGNhdGNoKGUpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ1ZhbHVlIG5vdCByZXByZXNlbnRhYmxlIGFzIHN0cmluZycsIHZhbHVlKVxuICAgICAgdGhyb3cgbmV3IEVycm9yKCdWYWx1ZSBjb3VsZCBub3QgYmUgc3RvcmVkJylcbiAgICB9XG4gIH1cblxuICBkZWxldGUoa2V5OiBzdHJpbmcpOiBhbnkge1xuICAgIGNvbnN0IHZhbHVlID0gdGhpcy5nZXQoa2V5KVxuICAgIHdpbmRvdy5sb2NhbFN0b3JhZ2UucmVtb3ZlSXRlbSh0aGlzLnByZWZpeCArIGtleSlcbiAgICByZXR1cm4gdmFsdWVcbiAgfVxufVxuXG4vKipcbiAqIEEgc3RvcmFnZSBoYW5kbGVyIHRvIHN0b3JlIGRhdGEgaW4gdGVtcG9yYXJ5IG1lbW9yeS5cbiAqXG4gKiBBbGwgZGF0YSBpcyBsb3N0IHdoZW4gdGhlIHBhZ2UgaXMgcmVsb2FkZWRcbiAqL1xuZXhwb3J0IGNsYXNzIFRlbXBvcmFyeVN0b3JhZ2Uge1xuICBkYXRhOiBhbnlcbiAgY29uc3RydWN0b3IoKSB7XG4gICAgdGhpcy5kYXRhID0ge31cbiAgfVxuXG4gIGdldChrZXk6IHN0cmluZywgZmFsbGJhY2s6IGFueSA9IHVuZGVmaW5lZCk6IGFueSB7XG4gICAgaWYgKHR5cGVvZiB0aGlzLmRhdGFba2V5XSAhPT0gJ3VuZGVmaW5lZCcpIHtcbiAgICAgIHJldHVybiB0aGlzLmRhdGFba2V5XVxuICAgIH1cblxuICAgIHJldHVybiBmYWxsYmFja1xuICB9XG5cbiAgc2V0PFR5cGU+KGtleTogc3RyaW5nLCB2YWx1ZTogVHlwZSk6IFR5cGUge1xuICAgIGlmICh2YWx1ZSA9PT0gbnVsbCB8fCB0eXBlb2YgdmFsdWUgPT09ICd1bmRlZmluZWQnKSB7XG4gICAgICB0aGlzLmRlbGV0ZShrZXkpXG4gICAgICByZXR1cm4gdmFsdWVcbiAgICB9XG5cbiAgICB0aGlzLmRhdGFba2V5XSA9IHZhbHVlXG4gICAgcmV0dXJuIHRoaXMuZGF0YVtrZXldXG4gIH1cblxuICBkZWxldGUoa2V5OiBzdHJpbmcpOiBhbnkge1xuICAgIGNvbnN0IHZhbHVlID0gdGhpcy5nZXQoa2V5KVxuXG4gICAgaWYgKGtleSBpbiB0aGlzLmRhdGEpIHtcbiAgICAgIGRlbGV0ZSB0aGlzLmRhdGFba2V5XVxuICAgIH1cblxuICAgIHJldHVybiB2YWx1ZVxuICB9XG59XG4iLCAiaW50ZXJmYWNlIFN0cmluZ01hcCB7IFtpbmRleDpzdHJpbmddOiBzdHJpbmcgfVxuXG4vLyBVSSB0cmFuc2xhdGlvbnMuXG5kZWNsYXJlIGNvbnN0IFQyUl9UUkFOU0xBVElPTlM6IFN0cmluZ01hcFxuXG4vKipcbiAqIEVxdWl2YWxlbnQgb2YgSTE4bi50KCkuXG4gKlxuICogQHBhcmFtIHtzdHJpbmd9IGtleVxuICogICBTdHJpbmcgSUQuXG4gKiBAcGFyYW0ge3t9fSB2YXJzXG4gKiAgIEtleS12YWx1ZSBwYWlyIG9mIHZhcmlhYmxlcyB0byByZXBsYWNlLlxuICpcbiAqIEBleGFtcGxlXG4gKiAgIFQyUi50KCdoZWxsbycsIHsgbmFtZTogJ0p1bmlvcicgfSk7XG4gKlxuICogICBUaGlzIHJlcGxhY2VzICdAbmFtZScgd2l0aCAnSnVuaW9yJy5cbiAqXG4gKiBAcmV0dXJucyB7c3RyaW5nfVxuICogICBUcmFuc2xhdGVkIHN0cmluZyBpZiBhdmFpbGFibGUuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiB0cmFuc2xhdGUoa2V5OiBzdHJpbmcsIHZhcnM6IFN0cmluZ01hcCA9IHt9KTogc3RyaW5nIHtcbiAgaWYgKHR5cGVvZiBUMlJfVFJBTlNMQVRJT05TW2tleV0gPT09ICd1bmRlZmluZWQnKSB7XG4gICAgY29uc3QgbGFuZyA9ICQoJ2h0bWwnKS5hdHRyKCdsYW5nJykgfHwgJz8/J1xuICAgIHJldHVybiBgdHJhbnNsYXRpb24gbWlzc2luZzogJHtsYW5nfS4ke2tleX1gXG4gIH1cblxuICBsZXQgcmVzdWx0OiBzdHJpbmcgPSBUMlJfVFJBTlNMQVRJT05TW2tleV07XG4gIGZvciAoY29uc3QgbmFtZSBpbiB2YXJzKSB7XG4gICAgcmVzdWx0ID0gcmVzdWx0LnJlcGxhY2UoJ0AnICsgbmFtZSwgdmFyc1tuYW1lXSlcbiAgfVxuXG4gIHJldHVybiByZXN1bHQ7XG59XG4iLCAiLyoqXG4gKiBBIHdyYXBwZXIgZm9yIEphdmFTY3JpcHQncyBEYXRlIG9iamVjdC5cbiAqL1xuZXhwb3J0IGNsYXNzIERhdGVUaW1lIHtcblxuICByZWFkb25seSBkYXRlOiBEYXRlO1xuXG4gIGNvbnN0cnVjdG9yKGRhdGU6IERhdGUgfCB1bmRlZmluZWQgPSB1bmRlZmluZWQpIHtcbiAgICB0aGlzLmRhdGUgPSBkYXRlIHx8IG5ldyBEYXRlKClcbiAgfVxuXG4gIC8qKlxuICAgKiBGb3JtYXQgZGF0ZSBhcyBZWVlZLU1NLURELlxuICAgKlxuICAgKiBAcGFyYW0ge0RhdGV9IGRhdGVcbiAgICogICBBIGRhdGUuXG4gICAqXG4gICAqIEByZXR1cm5zIHtTdHJpbmd9XG4gICAqICAgSFRNTC1mcmllbmRseSBkYXRlLCBlLmcuIDIwMjEtMDItMjguXG4gICAqL1xuICB0b0hUTUxEYXRlU3RyaW5nKCk6IHN0cmluZyB7XG4gICAgY29uc3QgeXl5eSA9IHRoaXMuZGF0ZS5nZXRGdWxsWWVhcigpO1xuICAgIGNvbnN0IG1tID0gKHRoaXMuZGF0ZS5nZXRNb250aCgpICsgMSkudG9TdHJpbmcoKS5wYWRTdGFydCgyLCAnMCcpXG4gICAgY29uc3QgZGQgPSB0aGlzLmRhdGUuZ2V0RGF0ZSgpLnRvU3RyaW5nKCkucGFkU3RhcnQoMiwgJzAnKVxuXG4gICAgcmV0dXJuIGAke3l5eXl9LSR7bW19LSR7ZGR9YFxuICB9XG5cbiAgLyoqXG4gICAqIEZvcm1hdCBkYXRlIGluIElTTyBmb3JtYXQuXG4gICAqXG4gICAqIEV4YW1wbGU6IDIwMjEtMDgtMjhUMTA6MzI6NDMuMTQ0WlxuICAgKlxuICAgKiBAcGFyYW0gemVyb1RpbWVcbiAgICogICBXaGV0aGVyIHRpbWUgc2hvdWxkIGJlIHNldCB0byAwMDowMDowMC5cbiAgICovXG4gIHRvSVNPU3RyaW5nKHplcm9UaW1lID0gZmFsc2UpOiBzdHJpbmcge1xuICAgIGlmICghemVyb1RpbWUpIHtcbiAgICAgIHJldHVybiB0aGlzLmRhdGUudG9JU09TdHJpbmcoKVxuICAgIH1cblxuICAgIHJldHVybiB0aGlzLmRhdGUudG9JU09TdHJpbmcoKS5zcGxpdCgnVCcpWzBdICsgJ1QwMDowMDowMC4wMDBaJ1xuICB9XG5cbiAgLyoqXG4gICAqIENyZWF0ZXMgYW4gaW5zdGFuY2UgZnJvbSBhIGRhdGUgc3RyaW5nLlxuICAgKlxuICAgKiBAcGFyYW0ge3N0cmluZ30gZGF0ZVxuICAgKiAgIFRoZSBzdHJpbmcgdG8gcGFyc2UgYXMgYSBkYXRlLlxuICAgKlxuICAgKiBAcmV0dXJucyB7RGF0ZVRpbWV8dW5kZWZpbmVkfVxuICAgKiAgIFRoZSBkYXRlIGFzIGFuIG9iamVjdC5cbiAgICovXG4gIHN0YXRpYyBmcm9tU3RyaW5nKGRhdGU6IHN0cmluZyk6IERhdGVUaW1lIHtcbiAgICAvLyBEb24ndCB1c2UgRGF0ZS5wYXJzZSgpIGFzIGl0IHdvcmtzIGRpZmZlcmVudGx5IGRlcGVuZGluZyBvbiB0aGUgYnJvd3Nlci5cbiAgICBjb25zdCBkYXRlUGFydHM6IG51bWJlcltdID0gZGF0ZS5zcGxpdCgvW15cXGRdLykubWFwKChwYXJ0KSA9PiB7XG4gICAgICByZXR1cm4gcGFyc2VJbnQocGFydClcbiAgICB9KTtcblxuICAgIC8vIE11c3QgaGF2ZSBhdCBsZWFzdCB0aGUgXCJkYXRlXCIgcGFydC5cbiAgICBpZiAoZGF0ZVBhcnRzLmxlbmd0aCA8IDMpIHtcbiAgICAgIHRocm93IG5ldyBFcnJvcihgSW52YWxpZCBkYXRlOiAke2RhdGV9YClcbiAgICB9XG5cbiAgICAvLyBBc3N1bWUgdGltZSBwYXJ0cyB0byBiZSAwMCBpZiBub3QgZGVmaW5lZC5cbiAgICBmb3IgKGxldCBpID0gMzsgaSA8PSA2OyBpKyspIHtcbiAgICAgIGlmICh0eXBlb2YgZGF0ZVBhcnRzW2ldID09PSAndW5kZWZpbmVkJykge1xuICAgICAgICBkYXRlUGFydHNbaV0gPSAwO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIE5vIHBhcnQgb2YgdGhlIGRhdGUgY2FuIGJlIG5vbi1udW1lcmljLlxuICAgIGZvciAobGV0IGkgPSAxOyBpIDw9IDY7IGkrKykge1xuICAgICAgaWYgKGlzTmFOKGRhdGVQYXJ0c1tpXSkpIHRocm93IG5ldyBFcnJvcihgSW52YWxpZCBkYXRlOiAke2RhdGV9YClcbiAgICB9XG5cbiAgICBpZiAoZGF0ZVBhcnRzWzFdIDwgMSB8fCBkYXRlUGFydHNbMV0gPiAxMikge1xuICAgICAgdGhyb3cgbmV3IEVycm9yKGBJbnZhbGlkIGRhdGU6ICR7ZGF0ZX1gKVxuICAgIH1cblxuICAgIHRyeSB7XG4gICAgICByZXR1cm4gbmV3IERhdGVUaW1lKG5ldyBEYXRlKFxuICAgICAgICBkYXRlUGFydHNbMF0sXG4gICAgICAgIGRhdGVQYXJ0c1sxXSAtIDEsXG4gICAgICAgIGRhdGVQYXJ0c1syXSxcbiAgICAgICAgZGF0ZVBhcnRzWzNdLFxuICAgICAgICBkYXRlUGFydHNbNF0sXG4gICAgICAgIGRhdGVQYXJ0c1s1XSxcbiAgICAgICAgZGF0ZVBhcnRzWzZdXG4gICAgICApKTtcbiAgICB9IGNhdGNoKGUpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ0ludmFsaWQgZGF0ZScsIGRhdGUpXG4gICAgICB0aHJvdyBuZXcgRXJyb3IoYEludmFsaWQgZGF0ZTogJHtkYXRlfWApXG4gICAgfVxuICB9XG5cbn1cblxuZXhwb3J0IGVudW0gRHVyYXRpb25Sb3VuZGluZ01ldGhvZCB7XG4gIFVwID0gJ1UnLFxuICBEb3duID0gJ0QnLFxuICBSZWd1bGFyID0gJ1InXG59XG5cbi8qKlxuICogVG9nZ2wgdG8gUmVkbWluZSB0aW1lIGR1cmF0aW9uLlxuICpcbiAqIEBwYXJhbSB7c3RyaW5nfVxuICogICBBIGR1cmF0aW9uIGFzIGhoOm1tIG9yIHNlY29uZHMuXG4gKi9cbmV4cG9ydCBjbGFzcyBEdXJhdGlvbiB7XG5cbiAgLy8gTnVtYmVyIG9mIHNlY29uZHMgaW4gdGhlIGR1cmF0aW9uLlxuICBwcml2YXRlIF9zZWNvbmRzOiBudW1iZXI7XG5cbiAgLyoqXG4gICAqIENyZWF0ZXMgYSBEdXJhdGlvbiBvYmplY3QuXG4gICAqXG4gICAqIEBwYXJhbSBkdXJhdGlvbiBbT3B0aW9uYWxdIEEgZHVyYXRpb24uXG4gICAqXG4gICAqIEBleGFtcGxlIGQgPSBEdXJhdGlvbig5MClcbiAgICogQGV4YW1wbGUgZCA9IER1cmF0aW9uKCc5MCcpXG4gICAqIEBleGFtcGxlIGQgPSBEdXJhdGlvbignMTozMCcpXG4gICAqL1xuICBjb25zdHJ1Y3RvcihkdXJhdGlvbjogbnVtYmVyIHwgc3RyaW5nID0gMCkge1xuICAgIHRoaXMuX3NlY29uZHMgPSAwXG4gICAgZHVyYXRpb24gPSBkdXJhdGlvbiB8fCAwO1xuXG4gICAgaWYgKCdudW1iZXInID09PSB0eXBlb2YgZHVyYXRpb24pIHtcbiAgICAgIHRoaXMuc2Vjb25kcyA9IGR1cmF0aW9uO1xuICAgICAgcmV0dXJuXG4gICAgfVxuXG4gICAgaWYgKGR1cmF0aW9uLm1hdGNoKC9eXFxkKyQvKSkge1xuICAgICAgdGhpcy5zZWNvbmRzID0gcGFyc2VJbnQoZHVyYXRpb24pXG4gICAgICByZXR1cm5cbiAgICB9XG5cbiAgICB0cnkge1xuICAgICAgdGhpcy5zZXRISE1NKGR1cmF0aW9uKTtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICB0aHJvdyBuZXcgRXJyb3IoYFwiJHtkdXJhdGlvbn1cIiBpcyBub3QgYSBudW1iZXIgb3IgYW4gaGg6bW0gc3RyaW5nLmApXG4gICAgfVxuICB9XG5cbiAgZ2V0IGhvdXJzKCk6IG51bWJlciB7XG4gICAgcmV0dXJuIE1hdGguZmxvb3IodGhpcy5fc2Vjb25kcyAvIDM2MDApXG4gIH1cblxuICBnZXQgbWludXRlcygpOiBudW1iZXIge1xuICAgIHJldHVybiBNYXRoLmZsb29yKHRoaXMuX3NlY29uZHMgLyA2MClcbiAgfVxuXG4gIGdldCBzZWNvbmRzKCk6IG51bWJlciB7XG4gICAgcmV0dXJuIHRoaXMuX3NlY29uZHNcbiAgfVxuXG4gIHNldCBzZWNvbmRzKHZhbHVlOiBudW1iZXIpIHtcbiAgICBpZiAodmFsdWUgPCAwKSB7XG4gICAgICB0aHJvdyBuZXcgRXJyb3IoYFZhbHVlIGNhbm5vdCBiZSBuZWdhdGl2ZTogJHt2YWx1ZX1gKVxuICAgIH1cblxuICAgIHRoaXMuX3NlY29uZHMgPSB2YWx1ZVxuICB9XG5cbiAgLyoqXG4gICAqIFNldHMgZHVyYXRpb24gZnJvbSBob3VycyBhbmQgbWludXRlcy5cbiAgICpcbiAgICogU3VwcG9ydGVkIGZvcm1hdHM6XG4gICAqICAgLSAyID0gMmggMDBtXG4gICAqICAgLSAyOjMwID0gMmggMzBtXG4gICAqICAgLSA6NSA9IDBoIDVtXG4gICAqICAgLSA6MzAgPSAwaCAzMG1cbiAgICogICAtIDIuNTAgPSAyaCAzMG1cbiAgICogICAtIC41ID0gMGggMzBtXG4gICAqXG4gICAqIEBwYXJhbSB7c3RyaW5nfSBoaG1tXG4gICAqL1xuICBzZXRISE1NKGhobW06IHN0cmluZyk6IHZvaWQge1xuICAgIGxldCBwYXJ0czogc3RyaW5nW10gPSBbXVxuICAgIGxldCBwYXR0ZXJuOiBSZWdFeHBcbiAgICBsZXQgaGg6IG51bWJlciB8IG51bGxcbiAgICBsZXQgbW06IG51bWJlciB8IG51bGxcbiAgICBjb25zdCBlcnJvciA9IGBJbnZhbGlkIGhoOm1tIGZvcm1hdDogJHtoaG1tfWBcblxuICAgIC8vIFBhcnNlIGhoIG9ubHkuIEV4OiAyID0gMmggMDBtLlxuICAgIHBhdHRlcm4gPSAvXihcXGR7MCwyfSkkL1xuICAgIGlmIChoaG1tLm1hdGNoKHBhdHRlcm4pKSB7XG4gICAgICBjb25zdCBtYXRjaGVzID0gaGhtbS5tYXRjaChwYXR0ZXJuKSBhcyBSZWdFeHBNYXRjaEFycmF5XG4gICAgICBoaCA9IHBhcnNlSW50KG1hdGNoZXMucG9wKCkgYXMgc3RyaW5nKVxuICAgICAgdGhpcy5zZWNvbmRzID0gaGggKiA2MCAqIDYwXG4gICAgICByZXR1cm5cbiAgICB9XG5cbiAgICAvLyBQYXJzZSBoaDptbSBkdXJhdGlvbi4gRXg6IDI6MzAgPSAyaCAzMG0uXG4gICAgcGF0dGVybiA9IC9eKFxcZHswLDJ9KTooXFxkezAsMn0pJC87XG4gICAgaWYgKGhobW0ubWF0Y2gocGF0dGVybikpIHtcbiAgICAgIGNvbnN0IG1hdGNoZXMgPSBoaG1tLm1hdGNoKHBhdHRlcm4pIGFzIFJlZ0V4cE1hdGNoQXJyYXlcbiAgICAgIHBhcnRzID0gbWF0Y2hlcy5zbGljZSgtMilcbiAgICAgIG1tID0gcGFyc2VJbnQocGFydHMucG9wKCkgfHwgJzAnKVxuICAgICAgaGggPSBwYXJzZUludChwYXJ0cy5wb3AoKSB8fCAnMCcpXG5cbiAgICAgIGlmIChtbSA+IDU5KSB0aHJvdyBuZXcgRXJyb3IoZXJyb3IpXG5cbiAgICAgIHRoaXMuc2Vjb25kcyA9IGhoICogNjAgKiA2MCArIG1tICogNjBcbiAgICAgIHJldHVyblxuICAgIH1cblxuICAgIC8vIFBhcnNlIGhoLm1tIGFzIGRlY2ltYWwuIEV4OiAyLjUgPSAyaCAzMG0uXG4gICAgcGF0dGVybiA9IC9eKFxcZHswLDJ9KVxcLihcXGR7MSwyfSkkL1xuICAgIGlmIChoaG1tLm1hdGNoKHBhdHRlcm4pKSB7XG4gICAgICBjb25zdCBtYXRjaGVzID0gaGhtbS5tYXRjaChwYXR0ZXJuKSBhcyBSZWdFeHBNYXRjaEFycmF5XG4gICAgICBwYXJ0cyA9IG1hdGNoZXMuc2xpY2UoLTIpXG4gICAgICBoaCA9IHBhcnNlSW50KHBhcnRzWzBdIHx8ICcwJylcbiAgICAgIGhoID0gTWF0aC5yb3VuZChoaClcbiAgICAgIG1tID0gcGFyc2VJbnQocGFydHNbMV0gfHwgJzAnKVxuICAgICAgbW0gPSAoNjAgKiBtbSkgLyBNYXRoLnBvdygxMCwgcGFydHNbMV0ubGVuZ3RoKVxuXG4gICAgICB0aGlzLnNlY29uZHMgPSBoaCAqIDYwICogNjAgKyBtbSAqIDYwXG4gICAgICByZXR1cm5cbiAgICB9XG5cbiAgICB0aHJvdyBuZXcgRXJyb3IoZXJyb3IpXG4gIH1cblxuICAvKipcbiAgICogR2V0cyB0aGUgZHVyYXRpb24gYXMgaG91cnMgYW5kIG1pbnV0ZXMuXG4gICAqXG4gICAqIEByZXR1cm4gc3RyaW5nXG4gICAqICAgVGltZSBpbiBoaDptbSBmb3JtYXQuXG4gICAqL1xuICBhc0hITU0oKTogc3RyaW5nIHtcbiAgICBjb25zdCBoaDogc3RyaW5nID0gdGhpcy5ob3Vycy50b1N0cmluZygpLnBhZFN0YXJ0KDIsICcwJylcbiAgICBjb25zdCBtbTogc3RyaW5nID0gKHRoaXMubWludXRlcyAlIDYwKS50b1N0cmluZygpLnBhZFN0YXJ0KDIsICcwJylcblxuICAgIHJldHVybiBgJHtoaH06JHttbX1gXG4gIH1cblxuICAvKipcbiAgICogR2V0cyB0aGUgZHVyYXRpb24gYXMgaG91cnMgaW4gZGVjaW1hbHMuXG4gICAqXG4gICAqIEByZXR1cm4gc3RyaW5nXG4gICAqICAgVGltZSBpbiBob3VycyAoZGVjaW1hbCkuIEV4OiAxLjUgZm9yIDEgaHIgMzAgbWluLlxuICAgKi9cbiAgYXNEZWNpbWFsKCk6IHN0cmluZyB7XG4gICAgLy8gT25seSBjb25zaWRlciBmdWxsIG1pbnV0ZXMuXG4gICAgY29uc3QgaG91cnM6IG51bWJlciA9IHRoaXMubWludXRlcyAvIDYwXG4gICAgLy8gQ29udmVydCB0byBob3Vycy4gRXg6IDBoIDI1bSBiZWNvbWVzIDAuNDE2LlxuICAgIGNvbnN0IG91dHB1dDogc3RyaW5nID0gaG91cnMudG9GaXhlZCgzKVxuICAgIC8vIFNpbmNlIHRvRml4ZWQgcm91bmRzIG9mZiB0aGUgbGFzdCBkaWdpdCwgd2UgaWdub3JlIGl0LlxuICAgIHJldHVybiBvdXRwdXQuc3Vic3RyKDAsIG91dHB1dC5sZW5ndGggLSAxKTtcbiAgfVxuXG4gIGFkZChvdGhlcjogRHVyYXRpb24pOiB2b2lkIHtcbiAgICB0aGlzLnNlY29uZHMgPSB0aGlzLnNlY29uZHMgKyBvdGhlci5zZWNvbmRzXG4gIH1cblxuICBzdWIob3RoZXI6IER1cmF0aW9uKTogdm9pZCB7XG4gICAgLy8gRHVyYXRpb24gY2Fubm90IGJlIG5lZ2F0aXZlLlxuICAgIHRoaXMuc2Vjb25kcyA9IE1hdGgubWF4KHRoaXMuc2Vjb25kcyAtIG90aGVyLnNlY29uZHMsIDApXG4gIH1cblxuICAvKipcbiAgICogUm91bmRzIHRvIHRoZSBuZWFyZXN0IG1pbnV0ZXMuXG4gICAqXG4gICAqIEBwYXJhbSB7Kn0gbWludXRlc1xuICAgKiAgIE51bWJlciBvZiBtaW51dGVzIHRvIHJvdW5kIHRvLiBFeDogNSwgMTAgb3IgMTUuXG4gICAqIEBwYXJhbSB7RHVyYXRpb25Sb3VuZGluZ01ldGhvZH0gbWV0aG9kXG4gICAqICAgUm91bmRpbmcgbG9naWMuXG4gICAqL1xuICByb3VuZFRvKG1pbnV0ZXM6IG51bWJlciwgbWV0aG9kOiBEdXJhdGlvblJvdW5kaW5nTWV0aG9kKTogdm9pZCB7XG4gICAgaWYgKDAgPT09IG1pbnV0ZXMpIHJldHVyblxuICAgIGNvbnN0IHNlY29uZHM6IG51bWJlciA9IG1pbnV0ZXMgKiA2MDtcblxuICAgIC8vIERvIG5vdGhpbmcgaWYgbm8gY29ycmVjdGlvbiAvIHJvdW5kaW5nIGlzIHJlcXVpcmVkLlxuICAgIGNvbnN0IGNvcnJlY3Rpb246IG51bWJlciA9IHRoaXMuc2Vjb25kcyAlIHNlY29uZHM7XG4gICAgaWYgKGNvcnJlY3Rpb24gPT09IDApIHJldHVyblxuXG4gICAgLy8gUm91bmQgYWNjb3JkaW5nIHRvIHJvdW5kaW5nIG1ldGhvZC5cbiAgICBzd2l0Y2ggKG1ldGhvZCkge1xuICAgICAgY2FzZSBEdXJhdGlvblJvdW5kaW5nTWV0aG9kLlJlZ3VsYXI6XG4gICAgICAgIGlmIChjb3JyZWN0aW9uID49IHNlY29uZHMgLyAyKSB7XG4gICAgICAgICAgdGhpcy5yb3VuZFRvKG1pbnV0ZXMsIER1cmF0aW9uUm91bmRpbmdNZXRob2QuVXApO1xuICAgICAgICB9XG4gICAgICAgIGVsc2Uge1xuICAgICAgICAgIHRoaXMucm91bmRUbyhtaW51dGVzLCBEdXJhdGlvblJvdW5kaW5nTWV0aG9kLkRvd24pO1xuICAgICAgICB9XG4gICAgICAgIGJyZWFrO1xuXG4gICAgICBjYXNlIER1cmF0aW9uUm91bmRpbmdNZXRob2QuVXA6XG4gICAgICAgIHRoaXMuYWRkKG5ldyBEdXJhdGlvbihzZWNvbmRzIC0gY29ycmVjdGlvbikpO1xuICAgICAgICBicmVhaztcblxuICAgICAgY2FzZSBEdXJhdGlvblJvdW5kaW5nTWV0aG9kLkRvd246XG4gICAgICAgIHRoaXMuc3ViKG5ldyBEdXJhdGlvbihjb3JyZWN0aW9uKSk7XG4gICAgICAgIGJyZWFrO1xuXG4gICAgICBkZWZhdWx0OlxuICAgICAgICB0aHJvdyBuZXcgRXJyb3IoJ0ludmFsaWQgcm91bmRpbmcgbWV0aG9kLicpXG4gICAgfVxuICB9XG59XG4iLCAiZW51bSBUeXBlIHtcbiAgTm90aWNlID0gJ25vdGljZScsXG4gIEVycm9yID0gJ2Vycm9yJyxcbiAgV2FybmluZyA9ICd3YXJuaW5nJ1xufVxuXG4vKipcbiAqIERpc3BsYXlzIGEgcmFpbHMtc3R5bGUgZmxhc2ggbWVzc2FnZS5cbiAqL1xuZnVuY3Rpb24gbWVzc2FnZSh0ZXh0OiBzdHJpbmcsIHR5cGU6IFR5cGUgPSBUeXBlLk5vdGljZSk6IHZvaWQge1xuICBjb25zdCBodG1sID0gdGV4dC50cmltKClcblxuICAvLyBTZXZlcmFsIHJlcXVlc3RzIGNhbiBmYWlsIGZvciB0aGUgc2FtZSByZWFzb24sIGUuZy4gd2hlbiBpbXBvcnRpbmcgbWFueVxuICAvLyBlbnRyaWVzOyBzaG93IGVhY2ggbWVzc2FnZSBvbmx5IG9uY2UuXG4gIGNvbnN0IG5vcm1hbGl6ZWQgPSAkKCc8ZGl2IC8+JykuaHRtbChodG1sKS5odG1sKClcbiAgY29uc3QgaXNTaG93biA9ICQoYCNjb250ZW50ID4gLmZsYXNoLnQyci4ke3R5cGV9YClcbiAgICAudG9BcnJheSgpXG4gICAgLnNvbWUoKGVsKSA9PiBlbC5pbm5lckhUTUwgPT09IG5vcm1hbGl6ZWQpXG4gIGlmIChpc1Nob3duKSByZXR1cm5cblxuICAkKCcjY29udGVudCcpLnByZXBlbmQoYDxkaXYgY2xhc3M9XCJmbGFzaCB0MnIgJHt0eXBlfVwiPiR7aHRtbH08L2Rpdj5gKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGVycm9yKHRleHQ6IHN0cmluZyk6IHZvaWQge1xuICBtZXNzYWdlKHRleHQsIFR5cGUuRXJyb3IpXG59XG5cbmV4cG9ydCBmdW5jdGlvbiB3YXJuaW5nKHRleHQ6IHN0cmluZyk6IHZvaWQge1xuICBtZXNzYWdlKHRleHQsIFR5cGUuV2FybmluZylcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIG5vdGljZSh0ZXh0OiBzdHJpbmcpOiB2b2lkIHtcbiAgbWVzc2FnZSh0ZXh0LCBUeXBlLk5vdGljZSlcbn1cblxuLyoqXG4gKiBDbGVhcnMgYWxsIGZsYXNoIG1lc3NhZ2VzLlxuICovXG5leHBvcnQgZnVuY3Rpb24gY2xlYXIoKTogdm9pZCB7XG4gICQoJy50MnIuZmxhc2gnKS5yZW1vdmUoKTtcbn1cbiIsICJpbXBvcnQgKiBhcyBkYXRldGltZSBmcm9tIFwiLi9kYXRldGltZS5qc1wiXG5cbi8qKlxuICogUmVwbGFjZXMgY2VydGFpbiBjaGFyYWN0ZXJzIHdpdGggSFRNTCBlbnRpdGllcy5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGh0bWxFbnRpdHlFbmNvZGUoc3RyOiBzdHJpbmcpOiBzdHJpbmcge1xuICByZXR1cm4gJCgnPGRpdiAvPicpXG4gICAgLnRleHQoc3RyKVxuICAgIC50ZXh0KClcbiAgICAucmVwbGFjZSgvXCIvZywgJyZxdW90OycpXG4gICAgLnJlcGxhY2UoLycvZywgJyZhcG9zOycpXG4gICAgLnJlcGxhY2UoLzwvZywgJyZsdDsnKVxuICAgIC5yZXBsYWNlKC8+L2csICcmZ3Q7Jyk7XG59XG5cbi8qKlxuICogR2V0cyBkYXRlIGZyb20gd2luZG93LmxvY2F0aW9uLmhhc2guXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBnZXREYXRlRnJvbUxvY2F0aW9uSGFzaCgpOiBzdHJpbmcgfCB1bmRlZmluZWQge1xuICBjb25zdCBtYXRjaGVzID0gd2luZG93LmxvY2F0aW9uLmhhc2gubWF0Y2goL14jPyhbXFxkXXs0fS1bXFxkXXsyfS1bXFxkXXsyfSkkLyk7XG4gIGlmICghbWF0Y2hlcykgcmV0dXJuXG5cbiAgY29uc3QgbWF0Y2g6IHN0cmluZyA9IG1hdGNoZXMucG9wKCkgYXMgc3RyaW5nXG4gIHRyeSB7XG4gICAgcmV0dXJuIGRhdGV0aW1lLkRhdGVUaW1lLmZyb21TdHJpbmcobWF0Y2gpLnRvSFRNTERhdGVTdHJpbmcoKVxuICB9IGNhdGNoKGUpIHtcbiAgICBjb25zb2xlLmRlYnVnKCdEYXRlIG5vdCBkZXRlY3RlZCBpbiBVUkwgZnJhZ21lbnQnKVxuICB9XG59XG5cbi8qKlxuICogRXZlbnQgQ2FsbGJhY2suXG4gKlxuICogQ2FsbGJhY2tzIGZvciBjdXN0b20gZXZlbnRzLlxuICovXG5leHBvcnQgaW50ZXJmYWNlIEV2ZW50TGlzdGVuZXIgeyAoKTogdm9pZCB9XG5cbi8qKlxuICogRXZlbnQgTWFuYWdlci5cbiAqXG4gKiBIYW5kbGVzIHJlZ2lzdHJ5IGFuZCBkaXNwYXRjaCBvZiBldmVudHMuXG4gKi9cbmV4cG9ydCBjbGFzcyBFdmVudE1hbmFnZXIge1xuICByZWFkb25seSBsaXN0ZW5lcnM6IHsgW2luZGV4OiBzdHJpbmddOiBFdmVudExpc3RlbmVyW10gfVxuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIHRoaXMubGlzdGVuZXJzID0ge31cbiAgfVxuXG4gIHB1YmxpYyBvbihldmVudE5hbWU6IHN0cmluZywgY2FsbGJhY2s6IEV2ZW50TGlzdGVuZXIpOiB2b2lkIHtcbiAgICBpZiAodHlwZW9mIHRoaXMubGlzdGVuZXJzW2V2ZW50TmFtZV0gPT09ICd1bmRlZmluZWQnKSB7XG4gICAgICB0aGlzLmxpc3RlbmVyc1tldmVudE5hbWVdID0gW11cbiAgICB9XG5cbiAgICB0aGlzLmxpc3RlbmVyc1tldmVudE5hbWVdLnB1c2goY2FsbGJhY2spXG4gIH1cblxuICBwdWJsaWMgdHJpZ2dlcihldmVudE5hbWU6IHN0cmluZyk6IHZvaWQge1xuICAgIGlmICh0eXBlb2YgdGhpcy5saXN0ZW5lcnNbZXZlbnROYW1lXSA9PT0gJ3VuZGVmaW5lZCcpIHJldHVyblxuXG4gICAgZm9yIChjb25zdCBsaXN0ZW5lciBvZiB0aGlzLmxpc3RlbmVyc1tldmVudE5hbWVdKSB7XG4gICAgICBsaXN0ZW5lcigpXG4gICAgfVxuICB9XG59XG4iLCAiLyoqXG4gKiBFeHRyYWN0cyBhIGRpc3BsYXlhYmxlIGVycm9yIG1lc3NhZ2UgZnJvbSBhIGZhaWxlZCByZXF1ZXN0LlxuICpcbiAqIFBsdWdpbiBlbmRwb2ludHMgcmVzcG9uZCB3aXRoIHtcImVycm9yc1wiOiAuLi59LCB3aGVyZSBlcnJvcnMgaXMgYSBzdHJpbmcgb3JcbiAqIGFuIGFycmF5IG9mIHN0cmluZ3MuIFJldHVybnMgbnVsbCBpZiBubyBzaG9ydCwgbm9uLWVtcHR5IG1lc3NhZ2UgaXMgZm91bmQsXG4gKiBlLmcuIHdoZW4gdGhlIHJlc3BvbnNlIGlzIGFuIEhUTUwgZXJyb3IgcGFnZS5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGdldFJlcXVlc3RFcnJvck1lc3NhZ2UoeGhyPzogeyByZXNwb25zZUpTT04/OiB7IGVycm9ycz86IHVua25vd24gfSB9KTogc3RyaW5nIHwgbnVsbCB7XG4gIGNvbnN0IGVycm9ycyA9IHhociAmJiB4aHIucmVzcG9uc2VKU09OID8geGhyLnJlc3BvbnNlSlNPTi5lcnJvcnMgOiB1bmRlZmluZWRcbiAgY29uc3QgbWVzc2FnZXMgPSAoQXJyYXkuaXNBcnJheShlcnJvcnMpID8gZXJyb3JzIDogW2Vycm9yc10pXG4gICAgLmZpbHRlcigoZSk6IGUgaXMgc3RyaW5nID0+IHR5cGVvZiBlID09PSAnc3RyaW5nJylcbiAgICAubWFwKChlKSA9PiBlLnRyaW0oKSlcbiAgICAuZmlsdGVyKChlKSA9PiBlLmxlbmd0aCA+IDAgJiYgZS5sZW5ndGggPD0gMjAwKVxuXG4gIHJldHVybiBtZXNzYWdlcy5sZW5ndGggPiAwID8gbWVzc2FnZXMuam9pbignICcpIDogbnVsbFxufVxuXG4vKipcbiAqIFJlcXVlc3QgUXVldWUuXG4gKlxuICogU2VxdWVudGlhbGx5IGV4ZWN1dGVzIEFKQVggcmVxdWVzdHMuXG4gKi9cbmV4cG9ydCBjbGFzcyBSZXF1ZXN0UXVldWUge1xuXG4gIC8qKlxuICAgKiBSZXF1ZXN0cyB0byBiZSBwcm9jZXNzZWQuXG4gICAqIEBwcml2YXRlXG4gICAqL1xuICBwcml2YXRlIF9pdGVtczogSlF1ZXJ5LkFqYXhTZXR0aW5nc1tdXG5cbiAgLyoqXG4gICAqIFdoZXRoZXIgYSByZXF1ZXN0IGlzIGluIHByb2dyZXNzLlxuICAgKiBAcHJpdmF0ZVxuICAgKi9cbiAgcHJpdmF0ZSBfcmVxdWVzdEluUHJvZ3Jlc3M6IGJvb2xlYW5cblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICB0aGlzLl9pdGVtcyA9IFtdXG4gICAgdGhpcy5fcmVxdWVzdEluUHJvZ3Jlc3MgPSBmYWxzZVxuICB9XG5cbiAgLyoqXG4gICAqIE51bWJlciBvZiByZXF1ZXN0cyBjdXJyZW50bHkgaW4gdGhlIHF1ZXVlLlxuICAgKi9cbiAgZ2V0IGxlbmd0aCgpOiBudW1iZXIge1xuICAgIHJldHVybiB0aGlzLl9pdGVtcy5sZW5ndGhcbiAgfVxuXG4gIC8qKlxuICAgKiBBZGRzIGFuIEFKQVggcmVxdWVzdCB0byB0aGUgZXhlY3V0aW9uIHF1ZXVlLlxuICAgKlxuICAgKiBSZXF1ZXN0cyBiZSBleGVjdXRlZCBvbmUgYWZ0ZXIgdGhlIG90aGVyIHVudGlsIGFsbCBpdGVtcyBpbiB0aGUgcXVldWUgaGF2ZVxuICAgKiBiZWVuIHByb2Nlc3NlZC5cbiAgICovXG4gIGFkZEl0ZW0ob3B0czogSlF1ZXJ5LkFqYXhTZXR0aW5ncyk6IHZvaWQge1xuICAgIHRoaXMuX2l0ZW1zLnB1c2gob3B0cylcbiAgICB0aGlzLnByb2Nlc3NJdGVtKClcbiAgfVxuXG4gIC8qKlxuICAgKiBQcm9jZXNzZXMgdGhlIG5leHQgcmVxdWVzdC5cbiAgICovXG4gIHByb2Nlc3NJdGVtKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLmxlbmd0aCA9PT0gMCB8fCB0aGlzLl9yZXF1ZXN0SW5Qcm9ncmVzcykgcmV0dXJuXG4gICAgdGhpcy5fcmVxdWVzdEluUHJvZ3Jlc3MgPSB0cnVlO1xuXG4gICAgY29uc3QgdGhhdCA9IHRoaXNcbiAgICBjb25zdCBvcHRzID0gdGhpcy5faXRlbXMuc2hpZnQoKVxuICAgIGlmIChvcHRzID09PSB1bmRlZmluZWQpIHtcbiAgICAgIHJldHVyblxuICAgIH1cblxuICAgIGNvbnNvbGUuZGVidWcoJ1Byb2Nlc3NpbmcgQUpBWCBxdWV1ZSAoJyArIHRoaXMubGVuZ3RoICsgJyByZW1haW5pbmcpLicsIG9wdHMpXG5cbiAgICBjb25zdCBvcmlnaW5hbENhbGxiYWNrID0gb3B0cy5jb21wbGV0ZSBhcyBKUXVlcnkuQWpheC5Db21wbGV0ZUNhbGxiYWNrPEVsZW1lbnQ+XG4gICAgb3B0cy5jb21wbGV0ZSA9IGZ1bmN0aW9uICh4aHI6IEpRdWVyeS5qcVhIUiwgc3RhdHVzOiBKUXVlcnkuQWpheC5UZXh0U3RhdHVzKSB7XG4gICAgICBpZiAodHlwZW9mIG9yaWdpbmFsQ2FsbGJhY2sgIT09ICd1bmRlZmluZWQnKSB7XG4gICAgICAgIChvcmlnaW5hbENhbGxiYWNrKS5jYWxsKHRoaXMsIHhociwgc3RhdHVzKVxuICAgICAgfVxuXG4gICAgICAvLyBQcm9jZXNzIHRoZSBuZXh0IGl0ZW0gaW4gdGhlIHF1ZXVlLCBpZiBhbnkuXG4gICAgICB0aGF0Ll9yZXF1ZXN0SW5Qcm9ncmVzcyA9IGZhbHNlXG4gICAgICB0aGF0LnByb2Nlc3NJdGVtKClcbiAgICB9O1xuXG4gICAgLy8gUHJvY2VzcyBjdXJyZW50IGl0ZW0uXG4gICAgJC5hamF4KG9wdHMpO1xuICB9XG5cbn1cbiIsICJpbXBvcnQgKiBhcyBkYXRldGltZSBmcm9tIFwiLi9kYXRldGltZS5qc1wiXG5pbXBvcnQgKiBhcyBtb2RlbHMgZnJvbSBcIi4vbW9kZWxzLmpzXCJcbmltcG9ydCAqIGFzIGZsYXNoIGZyb20gXCIuL2ZsYXNoLmpzXCJcbmltcG9ydCAqIGFzIHV0aWxzIGZyb20gXCIuL3V0aWxzLmpzXCJcbmltcG9ydCB7dHJhbnNsYXRlIGFzIHR9IGZyb20gXCIuL2kxOG4uanNcIlxuaW1wb3J0IHtSZXF1ZXN0UXVldWUsIGdldFJlcXVlc3RFcnJvck1lc3NhZ2V9IGZyb20gXCIuL3JlcXVlc3QuanNcIlxuaW1wb3J0IHtUZW1wb3JhcnlTdG9yYWdlfSBmcm9tIFwiLi9zdG9yYWdlLmpzXCJcbmltcG9ydCB7VGltZUVudHJ5QWN0aXZpdHl9IGZyb20gXCIuL21vZGVscy5qc1wiXG5cbmludGVyZmFjZSBHZXRMYXN0RXhwb3J0RGF0ZUNhbGxiYWNrIHtcbiAgKGRhdGU6IGRhdGV0aW1lLkRhdGVUaW1lIHwgbnVsbCk6IHZvaWRcbn1cblxuaW50ZXJmYWNlIEdldFRpbWVFbnRyaWVzUGFyYW1zIHtcbiAgZnJvbTogZGF0ZXRpbWUuRGF0ZVRpbWVcbiAgdGlsbDogZGF0ZXRpbWUuRGF0ZVRpbWVcbn1cblxuaW50ZXJmYWNlIEdldFRpbWVFbnRyaWVzUmVzcG9uc2Uge1xuICB0aW1lX2VudHJpZXM6IG1vZGVscy5UaW1lRW50cnlbXVxufVxuXG5pbnRlcmZhY2UgR2V0VGltZUVudHJpZXNDYWxsYmFjayB7XG4gIChlbnRyaWVzOiBtb2RlbHMuVGltZUVudHJ5W10gfCBudWxsKTogdm9pZFxufVxuXG5pbnRlcmZhY2UgR2V0VGltZUVudHJ5QWN0aXZpdGllc1Jlc3BvbnNlIHtcbiAgdGltZV9lbnRyeV9hY3Rpdml0aWVzOiBtb2RlbHMuVGltZUVudHJ5QWN0aXZpdHlbXVxufVxuXG5pbnRlcmZhY2UgR2V0VGltZUVudHJ5QWN0aXZpdGllc0NhbGxiYWNrIHtcbiAgKGFjdGl2aXRpZXM6IFRpbWVFbnRyeUFjdGl2aXR5W10gfCBudWxsKTogdm9pZFxufVxuXG5pbnRlcmZhY2UgR2V0VG9nZ2xUaW1lRW50cmllc1BhcmFtcyB7XG4gIGZyb206IGRhdGV0aW1lLkRhdGVUaW1lXG4gIHRpbGw6IGRhdGV0aW1lLkRhdGVUaW1lXG4gIHdvcmtzcGFjZUlkOiBudW1iZXIgfCBudWxsXG59XG5cbmludGVyZmFjZSBHZXRUb2dnbFRpbWVFbnRyaWVzQ2FsbGJhY2sge1xuICAoZW50cmllczogbW9kZWxzLktleWVkVG9nZ2xUaW1lRW50cnlDb2xsZWN0aW9uKTogdm9pZFxufVxuXG5pbnRlcmZhY2UgR2V0VG9nZ2xXb3Jrc3BhY2VzQ2FsbGJhY2sge1xuICAod29ya3NwYWNlczogbW9kZWxzLlRvZ2dsV29ya3NwYWNlW10gfCBudWxsKTogdm9pZFxufVxuXG5pbnRlcmZhY2UgUG9zdFRpbWVFbnRyeVBhcmFtcyB7XG4gIHRpbWVfZW50cnk6IHtcbiAgICBzcGVudF9vbjogc3RyaW5nXG4gICAgaXNzdWVfaWQ6IG51bWJlclxuICAgIGNvbW1lbnRzOiBzdHJpbmdcbiAgICBhY3Rpdml0eV9pZDogbnVtYmVyIHwgbnVsbFxuICAgIGhvdXJzOiBzdHJpbmdcbiAgfSxcbiAgdG9nZ2xfaWRzOiBudW1iZXJbXVxufVxuXG5pbnRlcmZhY2UgUG9zdFRpbWVFbnRyeUNhbGxiYWNrIHtcbiAgKGVycm9yczogc3RyaW5nW10pOiB2b2lkXG59XG5cbi8qKlxuICogU2VuZHMgcmVxdWVzdHMgdG8gUmVkbWluZSBBUEkgZW5kcG9pbnRzLlxuICovXG5leHBvcnQgY2xhc3MgUmVkbWluZUFQSVNlcnZpY2Uge1xuICByZWFkb25seSBfYXBpS2V5OiBzdHJpbmdcbiAgcmVhZG9ubHkgX2Jhc2VVcmw6IHN0cmluZ1xuICByZWFkb25seSBfY2FjaGU6IFRlbXBvcmFyeVN0b3JhZ2VcbiAgcHVibGljIHJlcXVlc3RRdWV1ZTogUmVxdWVzdFF1ZXVlXG5cbiAgY29uc3RydWN0b3IoYXBpS2V5OiBzdHJpbmcpIHtcbiAgICB0aGlzLl9iYXNlVXJsID0gd2luZG93LmxvY2F0aW9uLm9yaWdpblxuICAgIHRoaXMuX2FwaUtleSA9IGFwaUtleVxuICAgIHRoaXMuX2NhY2hlID0gbmV3IFRlbXBvcmFyeVN0b3JhZ2UoKVxuICAgIHRoaXMucmVxdWVzdFF1ZXVlID0gbmV3IFJlcXVlc3RRdWV1ZSgpXG4gIH1cblxuICAvKipcbiAgICogU2VuZHMgYW4gQUpBWCByZXF1ZXN0IHRvIFJlZG1pbmUgd2l0aCB0aGUgZ2l2ZW4gb3B0aW9ucy5cbiAgICpcbiAgICogQXV0b21hdGljYWxseSBpbmplY3RzIGF1dGggaGVhZGVycy5cbiAgICpcbiAgICogQHBhcmFtIG9wdHNcbiAgICogICBSZXF1ZXN0IG9wdGlvbnMuXG4gICAqL1xuICByZXF1ZXN0KG9wdHM6IEpRdWVyeS5BamF4U2V0dGluZ3MpOiB2b2lkIHtcbiAgICBpZiAoIW9wdHMudXJsKSB0aHJvdyBuZXcgRXJyb3IoJ01pc3NpbmcgcmVxdWlyZWQgcGFyYW1ldGVyOiB1cmwnKVxuXG4gICAgaWYgKG9wdHMudXJsLm1hdGNoKC9eXFwvLykpIHtcbiAgICAgIG9wdHMudXJsID0gdGhpcy5fYmFzZVVybCArIG9wdHMudXJsXG4gICAgfVxuXG4gICAgb3B0cy5oZWFkZXJzID0gb3B0cy5oZWFkZXJzIHx8IHt9XG4gICAgb3B0cy5oZWFkZXJzWydYLVJlZG1pbmUtQVBJLUtleSddID0gdGhpcy5fYXBpS2V5XG4gICAgb3B0cy50aW1lb3V0ID0gb3B0cy50aW1lb3V0IHx8IDMwMDBcblxuICAgIHRoaXMucmVxdWVzdFF1ZXVlLmFkZEl0ZW0ob3B0cylcbiAgfVxuXG4gIGhhbmRsZVJlcXVlc3RTdWNjZXNzPFR5cGU+KHR5cGU6IHN0cmluZywgZGF0YTogVHlwZSk6IHZvaWQge1xuICAgIGNvbnNvbGUuZGVidWcoYFJlcXVlc3Qgc3VjY2VlZGVkOiAke3R5cGV9YCwgZGF0YSlcbiAgfVxuXG4gIGhhbmRsZVJlcXVlc3RFcnJvcih0eXBlOiBzdHJpbmcsIHhocj86IEpRdWVyeS5qcVhIUik6IHZvaWQge1xuICAgIGNvbnN0IG1lc3NhZ2UgPSBnZXRSZXF1ZXN0RXJyb3JNZXNzYWdlKHhocilcbiAgICBmbGFzaC5lcnJvcihtZXNzYWdlID8gdXRpbHMuaHRtbEVudGl0eUVuY29kZShtZXNzYWdlKSA6IHQoJ3Qyci5lcnJvci5hamF4X2xvYWQnKSlcbiAgICBjb25zb2xlLmVycm9yKGBSZXF1ZXN0IGZhaWxlZDogJHt0eXBlfWAsIG1lc3NhZ2UpXG4gIH1cblxuICAvKipcbiAgICogRmV0Y2hlcyBSZWRtaW5lIHRpbWUgZW50cmllcy5cbiAgICpcbiAgICogQHBhcmFtIHtvYmplY3R9IHBhcmFtc1xuICAgKiAgIFF1ZXJ5IHBhcmFtZXRlcnMuXG4gICAqIEBwYXJhbSB7ZnVuY3Rpb259IGNhbGxiYWNrXG4gICAqICAgUmVjZWl2ZXMgdGltZSBlbnRyaWVzIG9yIG51bGwuXG4gICAqL1xuICBnZXRUaW1lRW50cmllcyhwYXJhbXM6IEdldFRpbWVFbnRyaWVzUGFyYW1zLCBjYWxsYmFjazogR2V0VGltZUVudHJpZXNDYWxsYmFjayk6IHZvaWQge1xuICAgIGNvbnN0IHRoYXQgPSB0aGlzXG4gICAgdGhpcy5yZXF1ZXN0KHtcbiAgICAgIGFzeW5jOiB0cnVlLFxuICAgICAgbWV0aG9kOiAnZ2V0JyxcbiAgICAgIHVybDogJy90b2dnbDJyZWRtaW5lL3JlZG1pbmUvdGltZV9lbnRyaWVzJyxcbiAgICAgIGRhdGE6IHtcbiAgICAgICAgZnJvbTogcGFyYW1zLmZyb20udG9JU09TdHJpbmcodHJ1ZSksXG4gICAgICAgIHRpbGw6IHBhcmFtcy50aWxsLnRvSVNPU3RyaW5nKHRydWUpXG4gICAgICB9LFxuICAgICAgc3VjY2VzczogZnVuY3Rpb24gKGRhdGE6IEdldFRpbWVFbnRyaWVzUmVzcG9uc2UpIHtcbiAgICAgICAgaWYgKHR5cGVvZiBkYXRhLnRpbWVfZW50cmllcyA9PT0gJ3VuZGVmaW5lZCcpIHtcbiAgICAgICAgICB0aGF0LmhhbmRsZVJlcXVlc3RFcnJvcignUmVkbWluZSB0aW1lIGVudHJpZXMnKVxuICAgICAgICAgIGNhbGxiYWNrKG51bGwpXG4gICAgICAgICAgcmV0dXJuXG4gICAgICAgIH1cblxuICAgICAgICB0aGF0LmhhbmRsZVJlcXVlc3RTdWNjZXNzKCdSZWRtaW5lIHRpbWUgZW50cmllcycsIGRhdGEpXG5cbiAgICAgICAgY29uc3QgdGltZV9lbnRyaWVzOiBtb2RlbHMuVGltZUVudHJ5W10gPSBkYXRhLnRpbWVfZW50cmllcy5tYXAoKGVudHJ5OiBtb2RlbHMuVGltZUVudHJ5KSA9PiB7XG4gICAgICAgICAgZW50cnkuZHVyYXRpb24gPSBuZXcgZGF0ZXRpbWUuRHVyYXRpb24oXG4gICAgICAgICAgICBNYXRoLmZsb29yKHBhcnNlRmxvYXQoZW50cnkuaG91cnMpICogMzYwMClcbiAgICAgICAgICApXG4gICAgICAgICAgcmV0dXJuIGVudHJ5XG4gICAgICAgIH0pXG5cbiAgICAgICAgY2FsbGJhY2sodGltZV9lbnRyaWVzKTtcbiAgICAgIH0sXG4gICAgICBlcnJvcjogKHhocjogSlF1ZXJ5LmpxWEhSKSA9PiB7XG4gICAgICAgIHRoYXQuaGFuZGxlUmVxdWVzdEVycm9yKCdSZWRtaW5lIHRpbWUgZW50cmllcycsIHhocilcbiAgICAgICAgY2FsbGJhY2sobnVsbClcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIC8qKlxuICAgKiBGZXRjaGVzIGFuZCBjYWNoZXMgdGltZSBlbnRyeSBhY3Rpdml0aWVzLlxuICAgKlxuICAgKiBAcGFyYW0gY2FsbGJhY2tcbiAgICogICBmdW5jdGlvbiAoYWN0aXZpdGllcywgbnVsbCkge31cbiAgICovXG4gIGdldFRpbWVFbnRyeUFjdGl2aXRpZXMoY2FsbGJhY2s6IEdldFRpbWVFbnRyeUFjdGl2aXRpZXNDYWxsYmFjayk6IHZvaWQge1xuICAgIGNvbnN0IGFjdGl2aXRpZXM6IFRpbWVFbnRyeUFjdGl2aXR5W10gPSB0aGlzLl9jYWNoZS5nZXQoJ3JlZG1pbmUuYWN0aXZpdGllcycpXG4gICAgaWYgKGFjdGl2aXRpZXMpIHtcbiAgICAgIGNhbGxiYWNrKGFjdGl2aXRpZXMpXG4gICAgICByZXR1cm5cbiAgICB9XG5cbiAgICBjb25zdCB0aGF0ID0gdGhpc1xuICAgIHRoaXMucmVxdWVzdCh7XG4gICAgICB1cmw6ICcvZW51bWVyYXRpb25zL3RpbWVfZW50cnlfYWN0aXZpdGllcy5qc29uJyxcbiAgICAgIHN1Y2Nlc3M6IChkYXRhOiBHZXRUaW1lRW50cnlBY3Rpdml0aWVzUmVzcG9uc2UpID0+IHtcbiAgICAgICAgdGhhdC5oYW5kbGVSZXF1ZXN0U3VjY2VzcygnVGltZSBlbnRyeSBhY3Rpdml0aWVzJywgZGF0YSlcbiAgICAgICAgdGhhdC5fY2FjaGUuc2V0KCdyZWRtaW5lLmFjdGl2aXRpZXMnLCBkYXRhLnRpbWVfZW50cnlfYWN0aXZpdGllcylcbiAgICAgICAgY2FsbGJhY2soZGF0YS50aW1lX2VudHJ5X2FjdGl2aXRpZXMpXG4gICAgICB9LFxuICAgICAgZXJyb3I6ICh4aHI6IEpRdWVyeS5qcVhIUikgPT4ge1xuICAgICAgICB0aGF0LmhhbmRsZVJlcXVlc3RFcnJvcignVGltZSBlbnRyeSBhY3Rpdml0aWVzJywgeGhyKVxuICAgICAgICBjYWxsYmFjayhudWxsKVxuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgLyoqXG4gICAqIEZldGNoZXMgdGhlIGxhc3QgZGF0ZSBvbiB3aGljaCB0aW1lIGVudHJpZXMgd2VyZSBmb3VuZCBmb3IgdGhlIGN1cnJlbnQgdXNlci5cbiAgICpcbiAgICogVGltZSBlbnRyaWVzIGZvciBmdXR1cmUgZGF0ZXMgYXJlIGlnbm9yZWQuXG4gICAqXG4gICAqIEBwYXJhbSB7R2V0TGFzdEV4cG9ydERhdGVDYWxsYmFja30gY2FsbGJhY2tcbiAgICogICBSZWNlaXZlcyBhIERhdGUgb2JqZWN0IG9yIG51bGwuXG4gICAqL1xuICBnZXRMYXN0SW1wb3J0RGF0ZShjYWxsYmFjazogR2V0TGFzdEV4cG9ydERhdGVDYWxsYmFjayk6IHZvaWQge1xuICAgIGNvbnN0IG9wdHM6IEpRdWVyeS5BamF4U2V0dGluZ3MgPSB7fVxuICAgIG9wdHMudXJsID0gJy90aW1lX2VudHJpZXMuanNvbidcbiAgICBvcHRzLmRhdGEgPSB7XG4gICAgICB1c2VyX2lkOiAnbWUnLFxuICAgICAgbGltaXQ6IDEsXG4gICAgICAvLyBJZ25vcmUgZW50cmllcyBtYWRlIGluIHRoZSBmdXR1cmUuXG4gICAgICB0bzogKG5ldyBkYXRldGltZS5EYXRlVGltZSgpKS50b0hUTUxEYXRlU3RyaW5nKClcbiAgICB9XG5cbiAgICBjb25zdCB0aGF0ID0gdGhpc1xuICAgIG9wdHMuc3VjY2VzcyA9IChkYXRhOiBHZXRUaW1lRW50cmllc1Jlc3BvbnNlKSA9PiB7XG4gICAgICB0aGlzLmhhbmRsZVJlcXVlc3RTdWNjZXNzKCdMYXN0IGltcG9ydCBkYXRlJywgZGF0YSlcbiAgICAgIGlmIChkYXRhLnRpbWVfZW50cmllcy5sZW5ndGggPT09IDApIHtcbiAgICAgICAgY2FsbGJhY2sobnVsbClcbiAgICAgICAgcmV0dXJuXG4gICAgICB9XG5cbiAgICAgIGNvbnN0IGxhc3RUaW1lRW50cnkgPSBkYXRhLnRpbWVfZW50cmllcy5wb3AoKSBhcyBtb2RlbHMuVGltZUVudHJ5XG4gICAgICBjb25zdCBsYXN0SW1wb3J0RGF0ZSA9IGRhdGV0aW1lLkRhdGVUaW1lLmZyb21TdHJpbmcoYCR7bGFzdFRpbWVFbnRyeS5zcGVudF9vbn0gMDA6MDA6MDBgKVxuICAgICAgY2FsbGJhY2sobGFzdEltcG9ydERhdGUpXG4gICAgfVxuICAgIG9wdHMuZXJyb3IgPSAoeGhyOiBKUXVlcnkuanFYSFIpID0+IHtcbiAgICAgIHRoYXQuaGFuZGxlUmVxdWVzdEVycm9yKCdMYXN0IGltcG9ydCBkYXRlJywgeGhyKVxuICAgICAgY2FsbGJhY2sobnVsbClcbiAgICB9XG5cbiAgICB0aGlzLnJlcXVlc3Qob3B0cylcbiAgfVxuXG4gIC8qKlxuICAgKiBGZXRjaGVzIFRvZ2dsIHRpbWUgZW50cmllcy5cbiAgICpcbiAgICogQHBhcmFtIHtvYmplY3R9IHBhcmFtc1xuICAgKiAgIFF1ZXJ5IHBhcmFtZXRlcnMuXG4gICAqIEBwYXJhbSB7ZnVuY3Rpb259IGNhbGxiYWNrXG4gICAqICAgUmVjZWl2ZXMgVG9nZ2wgdGltZSBlbnRyeSBncm91cHMgb3IgbnVsbC5cbiAgICovXG4gIGdldFRvZ2dsVGltZUVudHJpZXMocGFyYW1zOiBHZXRUb2dnbFRpbWVFbnRyaWVzUGFyYW1zLCBjYWxsYmFjazogR2V0VG9nZ2xUaW1lRW50cmllc0NhbGxiYWNrKTogdm9pZCB7XG4gICAgY29uc3QgZGF0YSA9IHtcbiAgICAgIGZyb206IHBhcmFtcy5mcm9tLnRvSVNPU3RyaW5nKCksXG4gICAgICB0aWxsOiBwYXJhbXMudGlsbC50b0lTT1N0cmluZygpLFxuICAgICAgd29ya3NwYWNlX2lkOiBwYXJhbXMud29ya3NwYWNlSWQgfHwgbnVsbFxuICAgIH1cblxuICAgIHRoaXMucmVxdWVzdCh7XG4gICAgICB1cmw6ICcvdG9nZ2wycmVkbWluZS90b2dnbC90aW1lX2VudHJpZXMnLFxuICAgICAgZGF0YTogZGF0YSxcbiAgICAgIHN1Y2Nlc3M6ICh0aW1lX2VudHJpZXM6IG1vZGVscy5LZXllZFRvZ2dsVGltZUVudHJ5Q29sbGVjdGlvbikgPT4ge1xuICAgICAgICB0aGlzLmhhbmRsZVJlcXVlc3RTdWNjZXNzKCdUb2dnbCB0aW1lIGVudHJpZXMnLCB0aW1lX2VudHJpZXMpXG4gICAgICAgIGNhbGxiYWNrKHRpbWVfZW50cmllcylcbiAgICAgIH0sXG4gICAgICBlcnJvcjogKHhocjogSlF1ZXJ5LmpxWEhSKSA9PiB7XG4gICAgICAgIHRoaXMuaGFuZGxlUmVxdWVzdEVycm9yKCdUb2dnbCB0aW1lIGVudHJpZXMnLCB4aHIpXG4gICAgICAgIGNhbGxiYWNrKHt9KVxuICAgICAgfVxuICAgIH0pXG4gIH1cblxuICAvKipcbiAgICogRmV0Y2hlcyBhbmQgY2FjaGVzIFRvZ2dsIHdvcmtzcGFjZXMuXG4gICAqXG4gICAqIEBwYXJhbSB7ZnVuY3Rpb259IGNhbGxiYWNrXG4gICAqICAgUmVjZWl2ZXMgd29ya3NwYWNlcyBvciBudWxsLlxuICAgKi9cbiAgZ2V0VG9nZ2xXb3Jrc3BhY2VzKGNhbGxiYWNrOiBHZXRUb2dnbFdvcmtzcGFjZXNDYWxsYmFjayk6IHZvaWQge1xuICAgIGNvbnN0IHdvcmtzcGFjZXMgPSB0aGlzLl9jYWNoZS5nZXQoJ3RvZ2dsLndvcmtzcGFjZXMnKVxuICAgIGlmICh3b3Jrc3BhY2VzKSB7XG4gICAgICBjYWxsYmFjayh3b3Jrc3BhY2VzKVxuICAgICAgcmV0dXJuXG4gICAgfVxuXG4gICAgY29uc3QgdGhhdCA9IHRoaXNcbiAgICB0aGlzLnJlcXVlc3Qoe1xuICAgICAgdXJsOiAnL3RvZ2dsMnJlZG1pbmUvdG9nZ2wvd29ya3NwYWNlcycsXG4gICAgICBzdWNjZXNzOiAod29ya3NwYWNlczogbW9kZWxzLlRvZ2dsV29ya3NwYWNlW10pID0+IHtcbiAgICAgICAgdGhhdC5oYW5kbGVSZXF1ZXN0U3VjY2VzcygnVG9nZ2wgd29ya3NwYWNlcycsIHdvcmtzcGFjZXMpXG4gICAgICAgIHRoYXQuX2NhY2hlLnNldCgndG9nZ2wud29ya3NwYWNlcycsIHdvcmtzcGFjZXMpXG4gICAgICAgIGNhbGxiYWNrKHdvcmtzcGFjZXMpXG4gICAgICB9LFxuICAgICAgZXJyb3I6ICh4aHI6IEpRdWVyeS5qcVhIUikgPT4ge1xuICAgICAgICB0aGF0LmhhbmRsZVJlcXVlc3RFcnJvcignVG9nZ2wgd29ya3NwYWNlcycsIHhocilcbiAgICAgICAgY2FsbGJhY2sobnVsbClcbiAgICAgIH1cbiAgICB9KVxuICB9XG5cbiAgLyoqXG4gICAqIEF0dGVtcHRzIHRvIGNyZWF0ZSBhIFRpbWUgRW50cnkgb24gUmVkbWluZS5cbiAgICpcbiAgICogQHBhcmFtIHtQb3N0VGltZUVudHJ5UGFyYW1zfSBwYXJhbXNcbiAgICogICBUaW1lIGVudHJ5IGRhdGEuXG4gICAqIEBwYXJhbSB7UG9zdFRpbWVFbnRyeUNhbGxiYWNrfSBjYWxsYmFja1xuICAgKiAgIFJlY2VpdmVzIGFuIGFycmF5IG9mIGVycm9yIG1lc3NhZ2VzLCB3aGljaCBpcyBlbXB0eSBvbiBzdWNjZXNzLlxuICAgKi9cbiAgcG9zdFRpbWVFbnRyeShwYXJhbXM6IFBvc3RUaW1lRW50cnlQYXJhbXMsIGNhbGxiYWNrOiBQb3N0VGltZUVudHJ5Q2FsbGJhY2spOiB2b2lkIHtcbiAgICBjb25zdCB0aGF0ID0gdGhpc1xuICAgIHRoaXMucmVxdWVzdCh7XG4gICAgICBhc3luYzogdHJ1ZSxcbiAgICAgIHVybDogJy90b2dnbDJyZWRtaW5lL2ltcG9ydCcsXG4gICAgICBtZXRob2Q6ICdwb3N0JyxcbiAgICAgIGRhdGE6IEpTT04uc3RyaW5naWZ5KHBhcmFtcyksXG4gICAgICBjb250ZW50VHlwZTogJ2FwcGxpY2F0aW9uL2pzb24nLFxuICAgICAgc3VjY2VzczogKGRhdGE6IHN0cmluZ1tdKSA9PiB7XG4gICAgICAgIHRoYXQuaGFuZGxlUmVxdWVzdFN1Y2Nlc3MoJ1RpbWUgZW50cnkgaW1wb3J0JywgZGF0YSlcbiAgICAgICAgY2FsbGJhY2soW10pXG4gICAgICB9LFxuICAgICAgZXJyb3I6IGZ1bmN0aW9uKHhocjogSlF1ZXJ5LmpxWEhSKSB7XG4gICAgICAgIHRoYXQuaGFuZGxlUmVxdWVzdEVycm9yKCdUaW1lIGVudHJ5IGltcG9ydCcsIHhocilcbiAgICAgICAgbGV0IGVycm9yczogc3RyaW5nW11cblxuICAgICAgICB0cnkge1xuICAgICAgICAgIGNvbnN0IG9SZXNwb25zZSA9IEpTT04ucGFyc2UoeGhyLnJlc3BvbnNlVGV4dClcbiAgICAgICAgICBlcnJvcnMgPSAodHlwZW9mIG9SZXNwb25zZS5lcnJvcnMgPT09ICd1bmRlZmluZWQnKSA/IFsnVW5rbm93biBlcnJvciddIDogb1Jlc3BvbnNlLmVycm9yc1xuICAgICAgICB9IGNhdGNoIChlKSB7XG4gICAgICAgICAgZXJyb3JzID0gWydUaGUgc2VydmVyIHJldHVybmVkIGFuIHVuZXhwZWN0ZWQgcmVzcG9uc2UnXVxuICAgICAgICB9XG5cbiAgICAgICAgY2FsbGJhY2soZXJyb3JzKVxuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbn1cbiIsICJpbXBvcnQgKiBhcyBtb2RlbHMgZnJvbSBcIi4vbW9kZWxzLmpzXCJcbmltcG9ydCAqIGFzIGRhdGV0aW1lIGZyb20gXCIuL2RhdGV0aW1lLmpzXCJcbmltcG9ydCB7UmVkbWluZUFQSVNlcnZpY2V9IGZyb20gXCIuL3NlcnZpY2VzLmpzXCI7XG5cbmRlY2xhcmUgY29uc3QgVDJSX1JFRE1JTkVfQVBJX0tFWTogc3RyaW5nO1xuXG4vLyBSZWRtaW5lIHNlcnZpY2UuXG5jb25zdCByZWRtaW5lU2VydmljZSA9IG5ldyBSZWRtaW5lQVBJU2VydmljZShUMlJfUkVETUlORV9BUElfS0VZKVxuXG5pbnRlcmZhY2UgRHJvcGRvd25PcHRpb24ge1xuICBpZDogbnVtYmVyIHwgc3RyaW5nLFxuICBuYW1lOiBzdHJpbmdcbn1cblxuaW50ZXJmYWNlIERyb3Bkb3duT3B0aW9uRGljdGlvbmFyeSB7XG4gIFtpbmRleDpzdHJpbmddOiBzdHJpbmdcbn1cblxuZnVuY3Rpb24gYnVpbGREcm9wZG93bkZyb21EaWN0aW9uYXJ5KGRhdGE6IHtcbiAgb3B0aW9uczogRHJvcGRvd25PcHRpb25EaWN0aW9uYXJ5LFxuICBhdHRyaWJ1dGVzPzogeyBbaW5kZXg6c3RyaW5nXTogc3RyaW5nIH1cbiAgcGxhY2Vob2xkZXI/OiBzdHJpbmdcbn0pOiBKUXVlcnk8SFRNTEVsZW1lbnQ+IHtcbiAgY29uc3QgJGVsID0gJCgnPHNlbGVjdCAvPicpXG4gIGNvbnN0IHBsYWNlaG9sZGVyID0gZGF0YS5wbGFjZWhvbGRlciB8fCBudWxsXG4gIGNvbnN0IGF0dHJpYnV0ZXMgPSBkYXRhLmF0dHJpYnV0ZXMgfHwgbnVsbFxuXG4gIGlmIChwbGFjZWhvbGRlcikge1xuICAgICRlbC5hcHBlbmQoYDxvcHRpb24gdmFsdWU9XCJcIj4ke3BsYWNlaG9sZGVyfTwvb3B0aW9uPmApXG4gIH1cblxuICBpZiAoYXR0cmlidXRlcykge1xuICAgICRlbC5hdHRyKGF0dHJpYnV0ZXMpXG4gIH1cblxuICBmb3IgKGNvbnN0IHZhbHVlIGluIGRhdGEub3B0aW9ucykge1xuICAgIGNvbnN0IGxhYmVsID0gZGF0YS5vcHRpb25zW3ZhbHVlXVxuICAgICRlbC5hcHBlbmQoYDxvcHRpb24gdmFsdWU9XCIke3ZhbHVlfVwiPiR7bGFiZWx9PC9vcHRpb24+YClcbiAgfVxuXG4gIHJldHVybiAkZWxcbn1cblxuZnVuY3Rpb24gYnVpbGREcm9wZG93bkZyb21SZWNvcmRzKGRhdGE6IHtcbiAgcmVjb3JkczogRHJvcGRvd25PcHRpb25bXSxcbiAgYXR0cmlidXRlcz86IHsgW2luZGV4OnN0cmluZ106IHN0cmluZyB9LFxuICBwbGFjZWhvbGRlcj86IHN0cmluZ1xufSkge1xuICBjb25zdCBvcHRpb25zID0ge30gYXMgRHJvcGRvd25PcHRpb25EaWN0aW9uYXJ5XG4gIGZvciAoY29uc3QgcmVjb3JkIG9mIGRhdGEucmVjb3Jkcykge1xuICAgIG9wdGlvbnNbcmVjb3JkLmlkLnRvU3RyaW5nKCldID0gcmVjb3JkLm5hbWVcbiAgfVxuXG4gIHJldHVybiBidWlsZERyb3Bkb3duRnJvbURpY3Rpb25hcnkoe1xuICAgIG9wdGlvbnM6IG9wdGlvbnMsXG4gICAgYXR0cmlidXRlczogZGF0YS5hdHRyaWJ1dGVzLFxuICAgIHBsYWNlaG9sZGVyOiBkYXRhLnBsYWNlaG9sZGVyXG4gIH0pXG59XG5cbmludGVyZmFjZSBXaWRnZXRJbml0Q2FsbGJhY2sge1xuICAoZWw6IEhUTUxFbGVtZW50IHwgSFRNTElucHV0RWxlbWVudCk6IHZvaWRcbn1cblxuLyoqXG4gKiBJbml0aWFsaXplcyBhbGwgd2lkZ2V0cyBpbiB0aGUgZ2l2ZW4gZWxlbWVudC5cbiAqXG4gKiBAcGFyYW0ge0hUTUxFbGVtZW50fSBlbFxuICovXG5leHBvcnQgZnVuY3Rpb24gaW5pdGlhbGl6ZShlbCA9IGRvY3VtZW50LmJvZHkpOiB2b2lkIHtcbiAgJChlbCkuZmluZCgnW2RhdGEtdDJyLXdpZGdldF0nKVxuICAgIC5lYWNoKGZ1bmN0aW9uICgpIHtcbiAgICAgIGNvbnN0IHdpZGdldExpc3QgPSB0aGlzLmdldEF0dHJpYnV0ZSgnZGF0YS10MnItd2lkZ2V0JylcbiAgICAgIGlmICghd2lkZ2V0TGlzdCkgcmV0dXJuXG5cbiAgICAgIGZvciAoY29uc3Qgd2lkZ2V0IG9mIHdpZGdldExpc3Quc3BsaXQoJyAnKSkge1xuICAgICAgICAvLyBJbml0aWFsaXplIG9uZSB3aWRnZXQgb25seSBvbmNlIHBlciBlbGVtZW50LlxuICAgICAgICBjb25zdCBmbGFnID0gYFdpZGdldCR7d2lkZ2V0fVJlYWR5YFxuICAgICAgICBpZiAodGhpcy5kYXRhc2V0W2ZsYWddID09ICd0cnVlJykge1xuICAgICAgICAgIGNvbnRpbnVlXG4gICAgICAgIH1cblxuXG4gICAgICAgIGxldCBpbml0aWFsaXplcjogV2lkZ2V0SW5pdENhbGxiYWNrXG4gICAgICAgIHN3aXRjaCAod2lkZ2V0KSB7XG4gICAgICAgICAgY2FzZSAnVG9vbHRpcCc6XG4gICAgICAgICAgICBpbml0aWFsaXplciA9IGluaXRUb29sdGlwXG4gICAgICAgICAgICBicmVha1xuXG4gICAgICAgICAgY2FzZSAnVG9nZ2xSb3cnOlxuICAgICAgICAgICAgaW5pdGlhbGl6ZXIgPSBpbml0VG9nZ2xSb3dcbiAgICAgICAgICAgIGJyZWFrXG5cbiAgICAgICAgICBjYXNlICdEdXJhdGlvbklucHV0JzpcbiAgICAgICAgICAgIGluaXRpYWxpemVyID0gaW5pdER1cmF0aW9uSW5wdXRcbiAgICAgICAgICAgIGJyZWFrXG5cbiAgICAgICAgICBjYXNlICdEdXJhdGlvblJvdW5kaW5nTWV0aG9kRHJvcGRvd24nOlxuICAgICAgICAgICAgaW5pdGlhbGl6ZXIgPSBpbml0RHVyYXRpb25Sb3VuZGluZ01ldGhvZERyb3Bkb3duXG4gICAgICAgICAgICBicmVha1xuXG4gICAgICAgICAgY2FzZSAnUmVkbWluZUFjdGl2aXR5RHJvcGRvd24nOlxuICAgICAgICAgICAgaW5pdGlhbGl6ZXIgPSBpbml0UmVkbWluZUFjdGl2aXR5RHJvcGRvd25cbiAgICAgICAgICAgIGJyZWFrXG5cbiAgICAgICAgICBjYXNlICdUb2dnbFdvcmtzcGFjZURyb3Bkb3duJzpcbiAgICAgICAgICAgIGluaXRpYWxpemVyID0gaW5pdFRvZ2dsV29ya3NwYWNlRHJvcGRvd25cbiAgICAgICAgICAgIGJyZWFrXG5cbiAgICAgICAgICBkZWZhdWx0OlxuICAgICAgICAgICAgdGhyb3cgbmV3IEVycm9yKGBVbnJlY29nbml6ZWQgd2lkZ2V0OiAke3dpZGdldH1gKVxuICAgICAgICB9XG5cbiAgICAgICAgdGhpcy5kYXRhc2V0W2ZsYWddID0gJ3RydWUnXG4gICAgICAgIHRoaXMuY2xhc3NMaXN0LmFkZChgdDJyLXdpZGdldC0ke3dpZGdldH1gKVxuICAgICAgICBpbml0aWFsaXplcih0aGlzKVxuICAgICAgfVxuICAgIH0pO1xufVxuXG5mdW5jdGlvbiBpbml0VG9vbHRpcChlbDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgJChlbCkudG9vbHRpcCgpO1xufVxuXG5mdW5jdGlvbiBpbml0VG9nZ2xSb3coZWw6IEhUTUxFbGVtZW50KTogdm9pZCB7XG4gIGNvbnN0ICRlbCA9ICQoZWwpO1xuXG4gIC8vIElmIGNoZWNrYm94IGNoYW5nZXMsIHVwZGF0ZSB0b3RhbHMuXG4gICRlbC5maW5kKCcuY2ItaW1wb3J0JylcbiAgICAub24oJ2NoYW5nZScsIGZ1bmN0aW9uICgpIHtcbiAgICAgIGNvbnN0ICRjaGVja2JveCA9ICQodGhpcyk7XG4gICAgICBjb25zdCAkdHIgPSAkY2hlY2tib3guY2xvc2VzdCgndHInKTtcblxuICAgICAgLy8gSWYgdGhlIHJvdyBpcyBtYXJrZWQgZm9yIGltcG9ydCwgbWFrZSBmaWVsZHMgcmVxdWlyZWQuXG4gICAgICBpZiAoJGNoZWNrYm94LmlzKCc6Y2hlY2tlZCcpKSB7XG4gICAgICAgICR0ci5maW5kKCc6aW5wdXQnKVxuICAgICAgICAgIC5ub3QoJy5jYi1pbXBvcnQnKVxuICAgICAgICAgIC5yZW1vdmVBdHRyKCdkaXNhYmxlZCcpXG4gICAgICAgICAgLmF0dHIoJ3JlcXVpcmVkJywgJ3JlcXVpcmVkJyk7XG4gICAgICB9XG4gICAgICAvLyBPdGhlcndpc2UsIHRoZSBmaWVsZHMgYXJlIGRpc2FibGVkLlxuICAgICAgZWxzZSB7XG4gICAgICAgICR0ci5maW5kKCc6aW5wdXQnKVxuICAgICAgICAgIC5ub3QoJy5jYi1pbXBvcnQnKVxuICAgICAgICAgIC5yZW1vdmVBdHRyKCdyZXF1aXJlZCcpXG4gICAgICAgICAgLmF0dHIoJ2Rpc2FibGVkJywgJ2Rpc2FibGVkJylcbiAgICAgIH1cbiAgICB9KVxuICAgIC50cmlnZ2VyKCdjaGFuZ2UnKVxuXG4gICRlbC5maW5kKCc6aW5wdXQnKS50b29sdGlwKClcbn1cblxuZnVuY3Rpb24gaW5pdER1cmF0aW9uSW5wdXQoZWw6IEhUTUxFbGVtZW50KTogdm9pZCB7XG4gIGNvbnN0IGlucHV0ID0gZWwgYXMgSFRNTElucHV0RWxlbWVudFxuICBjb25zdCAkZWwgPSAkKGVsKTtcblxuICAkZWxcbiAgICAub24oJ2lucHV0JywgZnVuY3Rpb24oKSB7XG4gICAgICBjb25zdCB2YWwgPSAkZWwudmFsKCkgYXMgc3RyaW5nXG4gICAgICB0cnkge1xuICAgICAgICAvLyBJZiBhIGR1cmF0aW9uIG9iamVjdCBjb3VsZCBiZSBjcmVhdGVkLCB0aGVuIHRoZSB0aW1lIGlzIHZhbGlkLlxuICAgICAgICBuZXcgZGF0ZXRpbWUuRHVyYXRpb24odmFsKVxuICAgICAgICBpbnB1dC5zZXRDdXN0b21WYWxpZGl0eSgnJylcbiAgICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgICAgaW5wdXQuc2V0Q3VzdG9tVmFsaWRpdHkoKGUgYXMgRXJyb3IpLm1lc3NhZ2UpXG4gICAgICB9XG4gICAgfSlcbiAgICAvLyBVcGRhdGUgdG90YWxzIGFzIHRoZSB1c2VyIHVwZGF0ZXMgaG91cnMuXG4gICAgLm9uKCdrZXl1cCcsIGZ1bmN0aW9uIChlKSB7XG4gICAgICBjb25zdCAkaW5wdXQgPSAkKHRoaXMpXG4gICAgICBjb25zdCBkdXIgPSBuZXcgZGF0ZXRpbWUuRHVyYXRpb24oKVxuXG4gICAgICAvLyBEZXRlY3QgY3VycmVudCBkdXJhdGlvbi5cbiAgICAgIHRyeSB7XG4gICAgICAgIGR1ci5zZXRISE1NKCgkaW5wdXQudmFsKCkgYXMgc3RyaW5nKSk7XG4gICAgICB9IGNhdGNoKGUpIHtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuXG4gICAgICAvLyBSb3VuZCB0byB0aGUgbmVhcmVzdCA1IG1pbnV0ZXMgb3IgMTUgbWludXRlcy5cbiAgICAgIGNvbnN0IG1tID0gZHVyLm1pbnV0ZXMgJSA2MFxuICAgICAgY29uc3Qgc3RlcCA9IGUuc2hpZnRLZXkgPyAxNSA6IDVcbiAgICAgIGxldCBkZWx0YSA9IDBcblxuICAgICAgLy8gT24gXCJVcFwiIHByZXNzLlxuICAgICAgaWYgKGUua2V5ID09PSAnQXJyb3dVcCcpIHtcbiAgICAgICAgZGVsdGEgPSBzdGVwIC0gKG1tICUgc3RlcCk7XG4gICAgICAgIGR1ci5hZGQobmV3IGRhdGV0aW1lLkR1cmF0aW9uKGRlbHRhICogNjApKTtcbiAgICAgIH1cbiAgICAgIC8vIE9uIFwiRG93blwiIHByZXNzLlxuICAgICAgZWxzZSBpZiAoZS5rZXkgPT09ICdBcnJvd0Rvd24nKSB7XG4gICAgICAgIGRlbHRhID0gKG1tICUgc3RlcCkgfHwgc3RlcDtcbiAgICAgICAgZHVyLnN1YihuZXcgZGF0ZXRpbWUuRHVyYXRpb24oZGVsdGEgKiA2MCkpO1xuICAgICAgfVxuICAgICAgLy8gRG8gbm90aGluZy5cbiAgICAgIGVsc2Uge1xuICAgICAgICByZXR1cm5cbiAgICAgIH1cblxuICAgICAgLy8gVXBkYXRlIHZhbHVlIGluIHRoZSBpbnB1dCBmaWVsZC5cbiAgICAgICQodGhpcykudmFsKGR1ci5hc0hITU0oKSkudHJpZ2dlcignaW5wdXQnKS50cmlnZ2VyKCdzZWxlY3QnKTtcbiAgICB9KVxuICAgIC5vbignY2hhbmdlJywgZnVuY3Rpb24gKCkge1xuICAgICAgY29uc3QgJGlucHV0ID0gJCh0aGlzKVxuICAgICAgY29uc3QgdmFsdWUgPSAkaW5wdXQudmFsKClcbiAgICAgIGNvbnN0IGR1ciA9IG5ldyBkYXRldGltZS5EdXJhdGlvbigpXG5cbiAgICAgIC8vIERldGVybWluZSB0aGUgdmlzaWJsZSB2YWx1ZS5cbiAgICAgIHRyeSB7XG4gICAgICAgIGR1ci5zZXRISE1NKHZhbHVlIGFzIHN0cmluZylcbiAgICAgIH0gY2F0Y2goZSkge1xuICAgICAgICBjb25zb2xlLmRlYnVnKGBDb3VsZCBub3QgdW5kZXJzdGFuZCB0aW1lOiAke3ZhbHVlfWApXG4gICAgICB9XG5cbiAgICAgIC8vIFVwZGF0ZSB0aGUgdmlzaWJsZSB2YWx1ZSBhbmQgdGhlIHRvdGFscy5cbiAgICAgICRpbnB1dC52YWwoZHVyLmFzSEhNTSgpKVxuICAgIH0pO1xufVxuXG5mdW5jdGlvbiBpbml0RHVyYXRpb25Sb3VuZGluZ01ldGhvZERyb3Bkb3duKGVsOiBIVE1MRWxlbWVudCk6IHZvaWQge1xuICBjb25zdCAkZWwgPSAkKGVsKTtcblxuICAvLyBQcmVwYXJlIHJvdW5kaW5nIG9wdGlvbnMuXG4gIGNvbnN0IG9wdGlvbnM6IERyb3Bkb3duT3B0aW9uRGljdGlvbmFyeSA9IHt9XG4gIG9wdGlvbnNbZGF0ZXRpbWUuRHVyYXRpb25Sb3VuZGluZ01ldGhvZC5SZWd1bGFyXSA9ICdSb3VuZCBvZmYnXG4gIG9wdGlvbnNbZGF0ZXRpbWUuRHVyYXRpb25Sb3VuZGluZ01ldGhvZC5VcF0gPSAnUm91bmQgdXAnXG4gIG9wdGlvbnNbZGF0ZXRpbWUuRHVyYXRpb25Sb3VuZGluZ01ldGhvZC5Eb3duXSA9ICdSb3VuZCBkb3duJ1xuXG4gIC8vIEdlbmVyYXRlIGEgU0VMRUNUIGVsZW1lbnQgYW5kIHVzZSBpdCdzIG9wdGlvbnMuXG4gIGNvbnN0ICRzZWxlY3QgPSBidWlsZERyb3Bkb3duRnJvbURpY3Rpb25hcnkoe1xuICAgIHBsYWNlaG9sZGVyOiAnRG9uXFwndCByb3VuZCcsXG4gICAgb3B0aW9uczogb3B0aW9uc1xuICB9KTtcblxuICAkZWwuYXBwZW5kKCRzZWxlY3QuZmluZCgnb3B0aW9uJykpO1xufVxuXG5mdW5jdGlvbiBpbml0UmVkbWluZUFjdGl2aXR5RHJvcGRvd24oZWw6IEhUTUxFbGVtZW50KTogdm9pZCB7XG4gIGNvbnN0ICRlbCA9ICQoZWwpXG4gIHJlZG1pbmVTZXJ2aWNlLmdldFRpbWVFbnRyeUFjdGl2aXRpZXMoKGFjdGl2aXRpZXM6IERyb3Bkb3duT3B0aW9uW10gfCBudWxsKSA9PiB7XG4gICAgaWYgKGFjdGl2aXRpZXMgPT09IG51bGwpIHJldHVyblxuXG4gICAgLy8gR2VuZXJhdGUgYSBTRUxFQ1QgZWxlbWVudCBhbmQgdXNlIGl0cyBvcHRpb25zLlxuICAgIGNvbnN0ICRzZWxlY3QgPSBidWlsZERyb3Bkb3duRnJvbVJlY29yZHMoe1xuICAgICAgcGxhY2Vob2xkZXI6ICRlbC5kYXRhKCdwbGFjZWhvbGRlcicpLFxuICAgICAgcmVjb3JkczogYWN0aXZpdGllc1xuICAgIH0pO1xuXG4gICAgJGVsLmFwcGVuZCgkc2VsZWN0LmZpbmQoJ29wdGlvbicpKS52YWwoJycpO1xuXG4gICAgY29uc3QgdmFsdWUgPSAkZWwuZGF0YSgnc2VsZWN0ZWQnKSB8fCAnJztcbiAgICAkZWwudmFsKHZhbHVlKS5yZW1vdmVEYXRhKCdzZWxlY3RlZCcpO1xuICB9KVxufVxuXG5mdW5jdGlvbiBpbml0VG9nZ2xXb3Jrc3BhY2VEcm9wZG93bihlbDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgY29uc3QgJGVsID0gJChlbCk7XG4gIHJlZG1pbmVTZXJ2aWNlLmdldFRvZ2dsV29ya3NwYWNlcygod29ya3NwYWNlczogbW9kZWxzLlRvZ2dsV29ya3NwYWNlW10gfCBudWxsKSA9PiB7XG4gICAgaWYgKHdvcmtzcGFjZXMgPT09IG51bGwpIHJldHVyblxuXG4gICAgLy8gR2VuZXJhdGUgYSBTRUxFQ1QgZWxlbWVudCBhbmQgdXNlIGl0cyBvcHRpb25zLlxuICAgIGNvbnN0ICRzZWxlY3QgPSBidWlsZERyb3Bkb3duRnJvbVJlY29yZHMoe1xuICAgICAgcGxhY2Vob2xkZXI6ICRlbC5kYXRhKCdwbGFjZWhvbGRlcicpIGFzIHN0cmluZyxcbiAgICAgIHJlY29yZHM6IHdvcmtzcGFjZXMgYXMgRHJvcGRvd25PcHRpb25bXVxuICAgIH0pXG5cbiAgICAkZWwuYXBwZW5kKCRzZWxlY3QuZmluZCgnb3B0aW9uJykpXG5cbiAgICAvLyBNb3ZlZCBvcHRpb25zIGtlZXAgdGhlaXIgc2VsZWN0ZWQgc3RhdGUsIHdoaWNoIHdvdWxkIHNlbGVjdCB0aGUgbGFzdFxuICAgIC8vIHdvcmtzcGFjZTsgYWx3YXlzIHNldCB0aGUgdmFsdWUuIFdpdGhvdXQgYSBzYXZlZCBvbmUsIHNob3cgYWxsLlxuICAgIGNvbnN0IHZhbHVlID0gJGVsLmRhdGEoJ3NlbGVjdGVkJylcbiAgICAkZWwudmFsKHZhbHVlID8/ICcnKS5kYXRhKCdzZWxlY3RlZCcsIG51bGwpXG4gIH0pO1xufVxuIiwgImltcG9ydCAqIGFzIG1vZGVscyBmcm9tICcuL21vZGVscy5qcydcbmltcG9ydCAqIGFzIHV0aWxzIGZyb20gJy4vdXRpbHMuanMnXG5pbXBvcnQgKiBhcyBkYXRldGltZSBmcm9tICcuL2RhdGV0aW1lLmpzJ1xuXG5kZWNsYXJlIGNvbnN0IFQyUl9CVVRUT05fQUNUSU9OUzogc3RyaW5nXG5kZWNsYXJlIGNvbnN0IFQyUl9JQ09OX1NQUklURTogc3RyaW5nXG5kZWNsYXJlIGNvbnN0IGNvbnRleHRNZW51UmlnaHRDbGljazogeyAoKTogdm9pZCB9XG5cbmV4cG9ydCBmdW5jdGlvbiByZW5kZXJSZWRtaW5lUHJvamVjdExhYmVsKHByb2plY3Q6IG1vZGVscy5Qcm9qZWN0KTogc3RyaW5nIHtcbiAgY29uc3QgY2xhc3NlcyA9IFsncHJvamVjdCddO1xuICBpZiAocHJvamVjdC5zdGF0dXMgIT0gMSkge1xuICAgIGNsYXNzZXMucHVzaCgnY2xvc2VkJylcbiAgfVxuXG4gIHJldHVybiAnPGEgaHJlZj1cIicgKyBwcm9qZWN0LnBhdGggKyAnXCIgY2xhc3M9XCInICsgY2xhc3Nlcy5qb2luKCcgJykgKyAnXCIgdGFyZ2V0PVwiX2JsYW5rXCI+PHN0cm9uZz4nXG4gICAgKyB1dGlscy5odG1sRW50aXR5RW5jb2RlKHByb2plY3QubmFtZSlcbiAgICArICc8L3N0cm9uZz48L2E+Jztcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHJlbmRlclJlZG1pbmVQcm9qZWN0U3R1YkxhYmVsKCk6IHN0cmluZyB7XG4gIHJldHVybiAnPHNwYW4gY2xhc3M9XCJwcm9qZWN0XCI+PHN0cm9uZz4tPC9zdHJvbmc+PC9zcGFuPidcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHJlbmRlclJlZG1pbmVJc3N1ZUxhYmVsKGlzc3VlOiBtb2RlbHMuSXNzdWUpOiBzdHJpbmcge1xuICBjb25zdCBjbGFzc2VzID0gWydpc3N1ZSddXG4gIGlmIChpc3N1ZS5pc19jbG9zZWQpIHtcbiAgICBjbGFzc2VzLnB1c2goJ2Nsb3NlZCcpXG4gIH1cblxuICByZXR1cm4gJzxhIGhyZWY9XCInICsgaXNzdWUucGF0aCArICdcIiBjbGFzcz1cIicgKyBjbGFzc2VzLmpvaW4oJyAnKSArICdcIiB0YXJnZXQ9XCJfYmxhbmtcIj4nXG4gICAgKyB1dGlscy5odG1sRW50aXR5RW5jb2RlKGlzc3VlID8gaXNzdWUudHJhY2tlci5uYW1lIDogJy0nKVxuICAgICsgdXRpbHMuaHRtbEVudGl0eUVuY29kZShpc3N1ZSA/ICcgIycgKyBpc3N1ZS5pZCA6ICcnKVxuICAgICsgdXRpbHMuaHRtbEVudGl0eUVuY29kZShpc3N1ZS5zdWJqZWN0ID8gJzogJyArIGlzc3VlLnN1YmplY3QgOiAnJylcbiAgICArICc8L2E+J1xufVxuXG5leHBvcnQgZnVuY3Rpb24gcmVuZGVyUmVkbWluZUlzc3VlU3R1YkxhYmVsKGlzc3VlSWQ6IG51bWJlciB8IG51bGwpOiBzdHJpbmcge1xuICBpZiAoIWlzc3VlSWQpIHtcbiAgICByZXR1cm4gJ1Vua25vd24nXG4gIH1cblxuICByZXR1cm4gJyMnICsgaXNzdWVJZC50b1N0cmluZygpICsgJzogLSdcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHJlbmRlclRvZ2dsUm93KGRhdGE6IG1vZGVscy5Ub2dnbFRpbWVFbnRyeSk6IEpRdWVyeTxIVE1MRWxlbWVudD4ge1xuICBjb25zdCBpc3N1ZSA9IGRhdGEuaXNzdWVcbiAgY29uc3QgaXNzdWVMYWJlbDogc3RyaW5nID0gaXNzdWUgPyByZW5kZXJSZWRtaW5lSXNzdWVMYWJlbChpc3N1ZSkgOiByZW5kZXJSZWRtaW5lSXNzdWVTdHViTGFiZWwoZGF0YS5pc3N1ZV9pZClcbiAgY29uc3QgcHJvamVjdCA9IGRhdGEucHJvamVjdCB8fCBudWxsXG4gIGNvbnN0IHByb2plY3RMYWJlbCA9IHByb2plY3QgPyByZW5kZXJSZWRtaW5lUHJvamVjdExhYmVsKHByb2plY3QpIDogcmVuZGVyUmVkbWluZVByb2plY3RTdHViTGFiZWwoKVxuICBjb25zdCBvRHVyYXRpb24gPSBkYXRhLmR1cmF0aW9uIGFzIGRhdGV0aW1lLkR1cmF0aW9uXG4gIGNvbnN0IHJEdXJhdGlvbiA9IGRhdGEucm91bmRlZER1cmF0aW9uIGFzIGRhdGV0aW1lLkR1cmF0aW9uXG5cbiAgY29uc3QgbWFya3VwID0gJzx0ciBkYXRhLXQyci13aWRnZXQ9XCJUb2dnbFJvd1wiPidcbiAgICArICc8dGQgY2xhc3M9XCJjaGVja2JveFwiPjxpbnB1dCBjbGFzcz1cImNiLWltcG9ydFwiIHR5cGU9XCJjaGVja2JveFwiIHZhbHVlPVwiMVwiIHRpdGxlPVwiQ2hlY2sgdGhpcyBib3ggaWYgeW91IHdhbnQgdG8gaW1wb3J0IHRoaXMgZW50cnkuXCIgLz48L3RkPidcbiAgICArICc8dGQgY2xhc3M9XCJzdGF0dXNcIj48L3RkPidcbiAgICArICc8dGQgY2xhc3M9XCJpc3N1ZVwiPidcbiAgICArICc8aW5wdXQgZGF0YS1wcm9wZXJ0eT1cImlzc3VlX2lkXCIgdHlwZT1cImhpZGRlblwiICdcbiAgICArICdkYXRhLXZhbHVlPVwiJyArIHV0aWxzLmh0bWxFbnRpdHlFbmNvZGUoaXNzdWUgPyBpc3N1ZS5pZC50b1N0cmluZygpIDogJycpICsgJ1wiICdcbiAgICArICd2YWx1ZT1cIicgKyB1dGlscy5odG1sRW50aXR5RW5jb2RlKGlzc3VlID8gaXNzdWUuaWQudG9TdHJpbmcoKSA6ICcnKSArICdcIiAvPidcbiAgICArIHByb2plY3RMYWJlbCArICc8YnIgLz4nICsgaXNzdWVMYWJlbFxuICAgICsgJzwvdGQ+J1xuICAgICsgJzx0ZCBjbGFzcz1cImNvbW1lbnRzXCI+J1xuICAgICsgJzxpbnB1dCBkYXRhLXByb3BlcnR5PVwiY29tbWVudHNcIiB0eXBlPVwidGV4dFwiIHZhbHVlPVwiJyArIHV0aWxzLmh0bWxFbnRpdHlFbmNvZGUoZGF0YS5jb21tZW50cykgKyAnXCIgbWF4bGVuZ3RoPVwiMjU1XCIgLz4nXG4gICAgKyAnPC90ZD4nXG4gICAgKyAnPHRkIGNsYXNzPVwiYWN0aXZpdHlcIj4nXG4gICAgKyAnPHNlbGVjdCBkYXRhLXByb3BlcnR5PVwiYWN0aXZpdHlfaWRcIiByZXF1aXJlZD1cInJlcXVpcmVkXCIgZGF0YS1wbGFjZWhvbGRlcj1cIi1cIiBkYXRhLXQyci13aWRnZXQ9XCJSZWRtaW5lQWN0aXZpdHlEcm9wZG93blwiPjwvc2VsZWN0PidcbiAgICArICc8L3RkPidcbiAgICArICc8dGQgY2xhc3M9XCJob3Vyc1wiPidcbiAgICArICc8aW5wdXQgZGF0YS1wcm9wZXJ0eT1cImhvdXJzXCIgcmVxdWlyZWQ9XCJyZXF1aXJlZFwiIGRhdGEtdDJyLXdpZGdldD1cIkR1cmF0aW9uSW5wdXRcIiB0eXBlPVwidGV4dFwiIHRpdGxlPVwiVmFsdWUgYXMgb24gVG9nZ2wgaXMgJyArIG9EdXJhdGlvbi5hc0hITU0oKSArICcuXCIgdmFsdWU9XCInICsgckR1cmF0aW9uLmFzSEhNTSgpICsgJ1wiIHNpemU9XCI2XCIgbWF4bGVuZ3RoPVwiNVwiIC8+J1xuICAgICsgJzwvdGQ+J1xuICAgICsgJzwvdHI+JztcblxuICAvLyBBdHRhY2ggdGhlIGVudHJ5IGZvciByZWZlcmVuY2UuXG4gIGNvbnN0ICR0ciA9ICQobWFya3VwKTtcbiAgJHRyLmRhdGEoJ3Qyci5lbnRyeScsIGRhdGEpO1xuXG4gIGxldCBzdGF0dXNMYWJlbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbFxuXG4gIHN3aXRjaCAoZGF0YS5zdGF0dXMpIHtcbiAgICBjYXNlICdwZW5kaW5nJzpcbiAgICAgIGlmIChkYXRhLmVycm9ycy5sZW5ndGggPiAwKSB7XG4gICAgICAgICR0ci5hZGRDbGFzcygndDJyLWVycm9yJyk7XG4gICAgICAgICR0ci5maW5kKCc6aW5wdXQnKS5hdHRyKCdkaXNhYmxlZCcsICdkaXNhYmxlZCcpO1xuICAgICAgICBzdGF0dXNMYWJlbCA9IHJlbmRlckltcG9ydFN0YXR1c0xhYmVsKCdJbnZhbGlkJywgZGF0YS5lcnJvcnMuam9pbihcIlxcblwiKSwgJ2Vycm9yJylcbiAgICAgIH1cbiAgICAgIGJyZWFrO1xuXG4gICAgY2FzZSAnaW1wb3J0ZWQnOlxuICAgICAgJHRyLmZpbmQoJy5jYi1pbXBvcnQnKS5yZW1vdmVBdHRyKCdjaGVja2VkJyk7XG4gICAgICAkdHIuYWRkQ2xhc3MoJ3Qyci1zdWNjZXNzJyk7XG4gICAgICAkdHIuZmluZCgnOmlucHV0JykuYXR0cignZGlzYWJsZWQnLCAnZGlzYWJsZWQnKTtcbiAgICAgIHN0YXR1c0xhYmVsID0gcmVuZGVySW1wb3J0U3RhdHVzTGFiZWwoJ0ltcG9ydGVkJylcbiAgICAgIGJyZWFrO1xuXG4gICAgY2FzZSAncnVubmluZyc6XG4gICAgICAkdHIuYWRkQ2xhc3MoJ3Qyci1ydW5uaW5nJyk7XG4gICAgICAkdHIuZmluZCgnOmlucHV0JykuYXR0cignZGlzYWJsZWQnLCAnZGlzYWJsZWQnKTtcbiAgICAgIHN0YXR1c0xhYmVsID0gcmVuZGVySW1wb3J0U3RhdHVzTGFiZWwoXG4gICAgICAgICdSdW5uaW5nJyxcbiAgICAgICAgJ1RoZSB0aW1lciBpcyBzdGlsbCBydW5uaW5nIG9uIFRvZ2dsLicsXG4gICAgICAgICdlcnJvcidcbiAgICAgIClcbiAgICAgIGJyZWFrO1xuXG4gICAgZGVmYXVsdDpcbiAgICAgIHRocm93IG5ldyBFcnJvcihgVW5yZWNvZ25pemVkIHN0YXR1czogJHtkYXRhLnN0YXR1c30uYClcbiAgfVxuXG4gIGlmIChzdGF0dXNMYWJlbCkge1xuICAgICR0ci5maW5kKCd0ZC5zdGF0dXMnKS5odG1sKHN0YXR1c0xhYmVsKVxuICB9XG5cbiAgcmV0dXJuICR0cjtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHJlbmRlclJlZG1pbmVSb3coZGF0YTogbW9kZWxzLlRpbWVFbnRyeSk6IEpRdWVyeTxIVE1MRWxlbWVudD4ge1xuICBjb25zdCBpc3N1ZSA9IGRhdGEuaXNzdWVcbiAgY29uc3QgaXNzdWVMYWJlbCA9IHJlbmRlclJlZG1pbmVJc3N1ZUxhYmVsKGlzc3VlKVxuICBjb25zdCBwcm9qZWN0ID0gZGF0YS5wcm9qZWN0XG4gIGNvbnN0IHByb2plY3RMYWJlbCA9IHJlbmRlclJlZG1pbmVQcm9qZWN0TGFiZWwocHJvamVjdClcbiAgY29uc3Qgb0R1cmF0aW9uID0gZGF0YS5kdXJhdGlvblxuICBvRHVyYXRpb24ucm91bmRUbygxLCBkYXRldGltZS5EdXJhdGlvblJvdW5kaW5nTWV0aG9kLlVwKVxuXG4gIGNvbnN0IG1hcmt1cCA9ICc8dHIgaWQ9XCJ0aW1lLWVudHJ5LScgKyBkYXRhLmlkICsgJ1wiICBjbGFzcz1cInRpbWUtZW50cnkgaGFzY29udGV4dG1lbnVcIj4nXG4gICAgKyAnPHRkIGNsYXNzPVwic3ViamVjdFwiPidcbiAgICArIHByb2plY3RMYWJlbCArICc8YnIgLz4nICsgaXNzdWVMYWJlbFxuICAgICsgJzxpbnB1dCB0eXBlPVwiY2hlY2tib3hcIiBuYW1lPVwiaWRzW11cIiB2YWx1ZT1cIicgKyBkYXRhLmlkICsgJ1wiIGhpZGRlbiAvPidcbiAgICArICc8L3RkPidcbiAgICArICc8dGQgY2xhc3M9XCJjb21tZW50c1wiPicgKyB1dGlscy5odG1sRW50aXR5RW5jb2RlKGRhdGEuY29tbWVudHMpICsgJzwvdGQ+J1xuICAgICsgJzx0ZCBjbGFzcz1cImFjdGl2aXR5XCI+JyArIHV0aWxzLmh0bWxFbnRpdHlFbmNvZGUoZGF0YS5hY3Rpdml0eS5uYW1lKSArICc8L3RkPidcbiAgICArICc8dGQgY2xhc3M9XCJob3Vyc1wiPicgKyBvRHVyYXRpb24uYXNISE1NKCkgKyAnPC90ZD4nXG4gICAgKyAnPHRkIGNsYXNzPVwiYnV0dG9uc1wiPicgKyBUMlJfQlVUVE9OX0FDVElPTlMgKyAnPC90ZD4nXG4gICAgKyAnPC90cj4nO1xuXG4gIGNvbnN0ICR0ciA9ICQobWFya3VwKVxuICAkdHIuZmluZCgnLmpzLWNvbnRleHRtZW51Jykub24oJ2NsaWNrJywgY29udGV4dE1lbnVSaWdodENsaWNrKVxuXG4gIHJldHVybiAkdHJcbn1cblxuLyoqXG4gKiBSZXR1cm5zIGFuIGltcG9ydCBzdGF0dXMgbGFiZWwgZWxlbWVudC5cbiAqXG4gKiBAcGFyYW0ge3N0cmluZ30gbGFiZWxcbiAqICAgQSBsYWJlbC5cbiAqIEBwYXJhbSB7c3RyaW5nfSBkZXNjcmlwdGlvblxuICogICBBIGRlc2NyaXB0aW9uIChkaXNwbGF5ZWQgYXMgdG9vbHRpcCkuXG4gKiBAcGFyYW0ge3N0cmluZ30gaWNvblxuICogICBBbiBpY29uLiBPbmUgb2YgY2hlY2tlZCwgZXJyb3IsIHdhcm4uXG4gKlxuICogQHJldHVybiB7SFRNTEVsZW1lbnR9XG4gKiAgIEEgc3BhbiBlbGVtZW50LlxuICovXG5leHBvcnQgZnVuY3Rpb24gcmVuZGVySW1wb3J0U3RhdHVzTGFiZWwoXG4gIGxhYmVsOiBzdHJpbmcsXG4gIGRlc2NyaXB0aW9uOiBzdHJpbmcgfCBudWxsID0gbnVsbCxcbiAgaWNvbiA9ICdjaGVja2VkJ1xuKTogSFRNTEVsZW1lbnQge1xuICBjb25zdCBlbCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKVxuICBlbC5kYXRhc2V0LnQycldpZGdldCA9ICdUb29sdGlwJ1xuICBlbC5jbGFzc0xpc3QuYWRkKCdpY29uJywgYGljb24tJHtpY29ufWApXG4gIGlmIChkZXNjcmlwdGlvbikge1xuICAgIGVsLnNldEF0dHJpYnV0ZSgndGl0bGUnLCBkZXNjcmlwdGlvbilcbiAgfVxuXG4gIGVsLmFwcGVuZENoaWxkKHJlbmRlckljb24oU1RBVFVTX0lDT05TW2ljb25dIHx8IGljb24pKVxuXG4gIGNvbnN0IHRleHQgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJylcbiAgdGV4dC5jbGFzc0xpc3QuYWRkKCdpY29uLWxhYmVsJylcbiAgdGV4dC50ZXh0Q29udGVudCA9IGxhYmVsXG4gIGVsLmFwcGVuZENoaWxkKHRleHQpXG5cbiAgcmV0dXJuIGVsXG59XG5cbi8qKlxuICogUmVkbWluZSdzIGljb24gZm9yIGVhY2ggdHlwZSBvZiBzdGF0dXMgbGFiZWwuXG4gKlxuICogUmVkbWluZSBoYXMgbm8gXCJlcnJvclwiIGljb247IGxpa2UgUmVkbWluZSwgdXNlIFwid2FybmluZ1wiLCB3aGljaCB0aGVcbiAqIFwiaWNvbi1lcnJvclwiIGNsYXNzIGNvbG9ycyByZWQuXG4gKi9cbmNvbnN0IFNUQVRVU19JQ09OUzogeyBbdHlwZTogc3RyaW5nXTogc3RyaW5nIH0gPSB7XG4gIGNoZWNrZWQ6ICdjaGVja2VkJyxcbiAgZXJyb3I6ICd3YXJuaW5nJ1xufVxuXG4vKipcbiAqIFJlbmRlcnMgYW4gaWNvbiBmcm9tIFJlZG1pbmUncyBTVkcgaWNvbiBzcHJpdGUsIGxpa2UgUmVkbWluZSdzIHNwcml0ZV9pY29uLlxuICpcbiAqIEBwYXJhbSB7c3RyaW5nfSBuYW1lXG4gKiAgIEFuIGljb24gaW4gUmVkbWluZSdzIHNwcml0ZSwgZS5nLiBcImNoZWNrZWRcIiBvciBcIndhcm5pbmdcIi5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlbmRlckljb24obmFtZTogc3RyaW5nKTogU1ZHRWxlbWVudCB7XG4gIGNvbnN0IHN2Z05zID0gJ2h0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnJ1xuXG4gIGNvbnN0IHN2ZyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnROUyhzdmdOcywgJ3N2ZycpXG4gIHN2Zy5jbGFzc0xpc3QuYWRkKCdzMTgnLCAnaWNvbi1zdmcnKVxuICBzdmcuc2V0QXR0cmlidXRlKCdhcmlhLWhpZGRlbicsICd0cnVlJylcblxuICBjb25zdCB1c2UgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50TlMoc3ZnTnMsICd1c2UnKVxuICB1c2Uuc2V0QXR0cmlidXRlKCdocmVmJywgYCR7VDJSX0lDT05fU1BSSVRFfSNpY29uLS0ke25hbWV9YClcbiAgc3ZnLmFwcGVuZENoaWxkKHVzZSlcblxuICByZXR1cm4gc3ZnXG59XG4iLCAiZGVjbGFyZSBjb25zdCBUMlJfUkVETUlORV9BUElfS0VZOiBzdHJpbmdcblxuaW1wb3J0IHtMb2NhbFN0b3JhZ2V9IGZyb20gXCIuL3Qyci9zdG9yYWdlLmpzXCJcbmltcG9ydCB7dHJhbnNsYXRlIGFzIHR9IGZyb20gXCIuL3Qyci9pMThuLmpzXCJcbmltcG9ydCB7UmVkbWluZUFQSVNlcnZpY2V9IGZyb20gXCIuL3Qyci9zZXJ2aWNlcy5qc1wiXG5pbXBvcnQgKiBhcyB3aWRnZXQgZnJvbSBcIi4vdDJyL3dpZGdldHMuanNcIlxuaW1wb3J0ICogYXMgbW9kZWxzIGZyb20gXCIuL3Qyci9tb2RlbHMuanNcIlxuaW1wb3J0ICogYXMgcmVuZGVyZXJzIGZyb20gXCIuL3Qyci9yZW5kZXJlcnMuanNcIlxuaW1wb3J0ICogYXMgZGF0ZXRpbWUgZnJvbSBcIi4vdDJyL2RhdGV0aW1lLmpzXCJcbmltcG9ydCAqIGFzIHV0aWxzIGZyb20gXCIuL3Qyci91dGlscy5qc1wiXG5pbXBvcnQgKiBhcyBmbGFzaCBmcm9tIFwiLi90MnIvZmxhc2guanNcIlxuXG4vKipcbiAqIFRoZSAnSW1wb3J0IHRvIFJlZG1pbmUnIGZvcm0uXG4gKi9cbmNsYXNzIEltcG9ydEZvcm0ge1xuICByZWFkb25seSBlbGVtZW50OiBKUXVlcnk8SFRNTEVsZW1lbnQ+XG4gIHJlYWRvbmx5IGltcG9ydEJ1dHRvbjogSlF1ZXJ5PEhUTUxFbGVtZW50PlxuICBwcml2YXRlIGZpbHRlckZvcm06IEZpbHRlckZvcm1cbiAgcHJpdmF0ZSByZWRtaW5lQVBJOiBSZWRtaW5lQVBJU2VydmljZVxuICBwcml2YXRlIHJlZG1pbmVSZXBvcnQ6IFJlZG1pbmVSZXBvcnRcbiAgcHJpdmF0ZSB0b2dnbFJlcG9ydDogVG9nZ2xSZXBvcnRcblxuICBwdWJsaWMgY29uc3RydWN0b3IoXG4gICAgZWxlbWVudDogSFRNTEVsZW1lbnQsXG4gICAgZmlsdGVyRm9ybTogRmlsdGVyRm9ybSxcbiAgICByZWRtaW5lQVBJOiBSZWRtaW5lQVBJU2VydmljZSxcbiAgICByZWRtaW5lUmVwb3J0OiBSZWRtaW5lUmVwb3J0LFxuICAgIHRvZ2dsUmVwb3J0OiBUb2dnbFJlcG9ydFxuICApIHtcbiAgICBjb25zdCB0aGF0ID0gdGhpc1xuICAgIHRoaXMuZWxlbWVudCA9ICQoZWxlbWVudClcbiAgICB0aGlzLmltcG9ydEJ1dHRvbiA9IHRoaXMuZWxlbWVudC5maW5kKCcjYnRuLWltcG9ydCcpXG5cbiAgICB0aGlzLmZpbHRlckZvcm0gPSBmaWx0ZXJGb3JtXG4gICAgdGhpcy5yZWRtaW5lQVBJID0gcmVkbWluZUFQSVxuICAgIHRoaXMucmVkbWluZVJlcG9ydCA9IHJlZG1pbmVSZXBvcnRcbiAgICB0aGlzLnRvZ2dsUmVwb3J0ID0gdG9nZ2xSZXBvcnRcblxuICAgIHRoaXMuZmlsdGVyRm9ybS5ldmVudE1hbmFnZXIub24oJ3ByZVN1Ym1pdCcsIGZ1bmN0aW9uKCkge1xuICAgICAgdGhhdC5kaXNhYmxlKClcbiAgICB9KVxuXG4gICAgdGhpcy5maWx0ZXJGb3JtLmV2ZW50TWFuYWdlci5vbigncG9zdFN1Ym1pdCcsIGZ1bmN0aW9uKCkge1xuICAgICAgdGhhdC5lbmFibGUoKVxuICAgIH0pXG5cbiAgICB0aGlzLmVsZW1lbnQub24oJ3N1Ym1pdCcsICgpID0+IHtcbiAgICAgIHRoYXQub25TdWJtaXQoKVxuICAgICAgcmV0dXJuIGZhbHNlXG4gICAgfSlcbiAgfVxuXG4gIHB1YmxpYyBvblN1Ym1pdCgpIHtcbiAgICBjb25zdCB0aGF0ID0gdGhpc1xuICAgIGNvbnN0IGZpbHRlckZvcm1WYWx1ZXMgPSB0aGlzLmZpbHRlckZvcm0uZ2V0VmFsdWVzKClcblxuICAgIGlmICghY29uZmlybSh0KCd0MnIuaW1wb3J0X2NvbmZpcm1hdGlvbicpKSkge1xuICAgICAgcmV0dXJuXG4gICAgfVxuXG4gICAgdGhpcy5kaXNhYmxlKClcbiAgICBmbGFzaC5jbGVhcigpXG5cbiAgICAvLyBJZiBubyBlbnRyaWVzIGFyZSBzZWxlY3RlZCBmb3IgaW1wb3J0LlxuICAgIGlmICh0aGlzLnRvZ2dsUmVwb3J0LmVsZW1lbnQuZmluZCgndGJvZHkgaW5wdXQuY2ItaW1wb3J0JykuZmlsdGVyKCc6Y2hlY2tlZCcpLmxlbmd0aCA9PT0gMCkge1xuICAgICAgZmxhc2guZXJyb3IodCgndDJyLmVycm9yLm5vX2VudHJpZXNfc2VsZWN0ZWQnKSk7XG4gICAgICB0aGlzLmVuYWJsZSgpXG4gICAgICByZXR1cm5cbiAgICB9XG5cbiAgICBjb25zb2xlLmluZm8oJ1NlbmRpbmcgdGltZSBlbnRyaWVzIHRvIFJlZG1pbmUuJylcbiAgICB0aGlzLnRvZ2dsUmVwb3J0LmVsZW1lbnQuZmluZCgndGJvZHkgdHInKS5lYWNoKGZ1bmN0aW9uICh0aGlzOiBIVE1MRWxlbWVudCkge1xuICAgICAgY29uc3QgJHRyID0gJCh0aGlzKVxuXG4gICAgICAvLyBJZiB0aGUgaXRlbSBpcyBub3QgbWFya2VkIGZvciBpbXBvcnQsIGlnbm9yZSBpdC5cbiAgICAgIGlmICghJHRyLmZpbmQoJ2lucHV0LmNiLWltcG9ydCcpLnByb3AoJ2NoZWNrZWQnKSkge1xuICAgICAgICByZXR1cm5cbiAgICAgIH1cblxuICAgICAgY29uc3QgdGltZUVudHJ5ID0ge1xuICAgICAgICBzcGVudF9vbjogZmlsdGVyRm9ybVZhbHVlc1snZGF0ZSddIGFzIHN0cmluZyxcbiAgICAgICAgaXNzdWVfaWQ6IHBhcnNlSW50KCR0ci5maW5kKCdbZGF0YS1wcm9wZXJ0eT1cImlzc3VlX2lkXCJdJykudmFsKCkgYXMgc3RyaW5nKSxcbiAgICAgICAgY29tbWVudHM6ICR0ci5maW5kKCdbZGF0YS1wcm9wZXJ0eT1cImNvbW1lbnRzXCJdJykudmFsKCkgYXMgc3RyaW5nLFxuICAgICAgICBhY3Rpdml0eV9pZDogcGFyc2VJbnQoJHRyLmZpbmQoJ1tkYXRhLXByb3BlcnR5PVwiYWN0aXZpdHlfaWRcIl0nKS52YWwoKSBhcyBzdHJpbmcpLFxuICAgICAgICBob3VyczogJzAuMDAnXG4gICAgICB9XG5cbiAgICAgIC8vIENvbnZlcnQgdGltZSB0byBSZWRtaW5lLWZyaWVuZGx5IGZvcm1hdCwgaS5lLiBoaDptbS5cbiAgICAgIGNvbnN0IGR1ciA9IG5ldyBkYXRldGltZS5EdXJhdGlvbigpXG4gICAgICB0cnkge1xuICAgICAgICBkdXIuc2V0SEhNTSgkdHIuZmluZCgnW2RhdGEtcHJvcGVydHk9XCJob3Vyc1wiXScpLnZhbCgpIGFzIHN0cmluZylcbiAgICAgICAgdGltZUVudHJ5LmhvdXJzID0gZHVyLmFzRGVjaW1hbCgpXG4gICAgICB9IGNhdGNoIChlKSB7XG4gICAgICAgIGNvbnNvbGUud2FybignRW50cnkgaWdub3JlZDogSW52YWxpZCBkdXJhdGlvbi4nLCB0aW1lRW50cnkpXG4gICAgICAgIHJldHVyblxuICAgICAgfVxuXG4gICAgICAvLyBJZ25vcmUgZW50cmllcyB3aXRoIDAgZHVyYXRpb24uXG4gICAgICBpZiAoZHVyLnNlY29uZHMgPCAzMCkge1xuICAgICAgICBjb25zb2xlLndhcm4oJ0VudHJ5IGlnbm9yZWQ6IER1cmF0aW9uIGlzIGxlc3MgdGhhbiAzMCBzZWNvbmRzLicsIHRpbWVFbnRyeSk7XG4gICAgICAgIHJldHVyblxuICAgICAgfVxuXG4gICAgICB0aGF0LnJlZG1pbmVBUEkucG9zdFRpbWVFbnRyeSh7XG4gICAgICAgIHRpbWVfZW50cnk6IHRpbWVFbnRyeSxcbiAgICAgICAgdG9nZ2xfaWRzOiAkdHIuZGF0YSgndDJyLmVudHJ5JykuaWRzXG4gICAgICB9LCAoZXJyb3JzOiBzdHJpbmdbXSkgPT4ge1xuICAgICAgICAvLyBJZiBhbGwgcmVxdWVzdHMgaGF2ZSBiZWVuIHByb2Nlc3NlZC5cbiAgICAgICAgaWYgKHRoYXQucmVkbWluZUFQSS5yZXF1ZXN0UXVldWUubGVuZ3RoID09PSAwKSB7XG4gICAgICAgICAgdGhhdC5lbmFibGUoKVxuICAgICAgICAgIHRoYXQucmVkbWluZVJlcG9ydC51cGRhdGUoKVxuICAgICAgICB9XG5cbiAgICAgICAgaWYgKGVycm9ycy5sZW5ndGggIT09IDApIHtcbiAgICAgICAgICAkdHIuYWRkQ2xhc3MoJ3Qyci1lcnJvcicpXG4gICAgICAgICAgY29uc3Qgc3RhdHVzTGFiZWwgPSByZW5kZXJlcnMucmVuZGVySW1wb3J0U3RhdHVzTGFiZWwoJ0ZhaWxlZCcsIGVycm9ycy5qb2luKFwiXFxuXCIpLCAnZXJyb3InKVxuICAgICAgICAgICR0ci5maW5kKCd0ZC5zdGF0dXMnKS5odG1sKHN0YXR1c0xhYmVsKVxuXG4gICAgICAgICAgcmV0dXJuXG4gICAgICAgIH1cblxuICAgICAgICAkdHIuYWRkQ2xhc3MoJ3Qyci1zdWNjZXNzJylcbiAgICAgICAgJHRyLmZpbmQoJzppbnB1dCcpLmF0dHIoJ2Rpc2FibGVkJywgJ2Rpc2FibGVkJylcbiAgICAgICAgJHRyLmZpbmQoJ2lucHV0LmNiLWltcG9ydCcpLnJlbW92ZUF0dHIoJ2NoZWNrZWQnKVxuXG4gICAgICAgIGNvbnN0IHN0YXR1c0xhYmVsID0gcmVuZGVyZXJzLnJlbmRlckltcG9ydFN0YXR1c0xhYmVsKCdJbXBvcnRlZCcpXG4gICAgICAgICR0ci5maW5kKCd0ZC5zdGF0dXMnKS5odG1sKHN0YXR1c0xhYmVsKVxuICAgICAgfSlcbiAgICB9KVxuICB9XG5cbiAgLyoqXG4gICAqIERpc2FibGVzIGZvcm0gc3VibWlzc2lvbi5cbiAgICovXG4gIHB1YmxpYyBkaXNhYmxlKCkge1xuICAgIHRoaXMuaW1wb3J0QnV0dG9uLmF0dHIoJ2Rpc2FibGVkJywgJ2Rpc2FibGVkJylcbiAgfVxuXG4gIC8qKlxuICAgKiBFbmFibGVzIGZvcm0gc3VibWlzc2lvbi5cbiAgICovXG4gIHB1YmxpYyBlbmFibGUoKSB7XG4gICAgdGhpcy5pbXBvcnRCdXR0b24ucmVtb3ZlQXR0cignZGlzYWJsZWQnKVxuICB9XG59XG5cbi8qKlxuICogVGhlIGZpbHRlci9vcHRpb25zIGZvcm0uXG4gKi9cbmludGVyZmFjZSBGaWx0ZXJGb3JtVmFsdWVzIHtcbiAgZGF0ZT86IHN0cmluZyxcbiAgJ2RlZmF1bHQtYWN0aXZpdHktaWQnPzogbnVtYmVyLFxuICAndG9nZ2wtd29ya3NwYWNlLWlkJz86IG51bWJlcixcbiAgJ3JvdW5kaW5nLXZhbHVlJz86IG51bWJlcixcbiAgJ3JvdW5kaW5nLW1ldGhvZCc/OiBkYXRldGltZS5EdXJhdGlvblJvdW5kaW5nTWV0aG9kXG59XG5cbmNsYXNzIEZpbHRlckZvcm0ge1xuICByZWFkb25seSBlbGVtZW50OiBKUXVlcnk8SFRNTEVsZW1lbnQ+XG4gIHJlYWRvbmx5IGV2ZW50TWFuYWdlcjogdXRpbHMuRXZlbnRNYW5hZ2VyXG4gIHByaXZhdGUgbG9jYWxTdG9yYWdlOiBMb2NhbFN0b3JhZ2VcblxuICBwdWJsaWMgY29uc3RydWN0b3IoZWxlbWVudDogSFRNTEVsZW1lbnQsIGxvY2FsU3RvcmFnZTogTG9jYWxTdG9yYWdlKSB7XG4gICAgY29uc3QgdGhhdCA9IHRoaXNcbiAgICB0aGlzLmVsZW1lbnQgPSAkKGVsZW1lbnQpXG4gICAgdGhpcy5sb2NhbFN0b3JhZ2UgPSBsb2NhbFN0b3JhZ2VcbiAgICB0aGlzLmV2ZW50TWFuYWdlciA9IG5ldyB1dGlscy5FdmVudE1hbmFnZXIoKVxuXG4gICAgLy8gSW5pdGlhbGl6ZSBhcHBseSBmaWx0ZXJzIGJ1dHRvbi5cbiAgICB0aGlzLmVsZW1lbnQuZmluZCgnI2J0bi1hcHBseS1maWx0ZXJzJylcbiAgICAgIC5vbignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgIHJldHVybiB0aGF0Lm9uU3VibWl0KClcbiAgICAgIH0pXG5cbiAgICAvLyBJbml0aWFsaXplIHJlc2V0IGZpbHRlcnMgYnV0dG9uLlxuICAgIHRoaXMuZWxlbWVudC5maW5kKCcjYnRuLXJlc2V0LWZpbHRlcnMnKVxuICAgICAgLm9uKCdjbGljaycsKCkgPT4ge1xuICAgICAgICB0aGF0LnJlc2V0KClcbiAgICAgICAgcmV0dXJuIGZhbHNlXG4gICAgICB9KVxuXG4gICAgLy8gU2hvdyB0aGUgcm91bmRpbmcgdmFsdWUgb25seSB3aGVuIGEgcm91bmRpbmcgbWV0aG9kIGlzIGNob3Nlbi5cbiAgICB0aGlzLmVsZW1lbnQuZmluZCgnI3JvdW5kaW5nLW1ldGhvZCcpXG4gICAgICAub24oJ2NoYW5nZScsICgpID0+IHtcbiAgICAgICAgdGhhdC50b2dnbGVSb3VuZGluZ1ZhbHVlKClcbiAgICAgIH0pXG5cbiAgICAvLyBIYW5kbGUgZmlsdGVyIGZvcm0gc3VibWlzc2lvbi5cbiAgICB0aGlzLmVsZW1lbnQub24oJ3N1Ym1pdCcsKGUpID0+IHtcbiAgICAgIGUucHJldmVudERlZmF1bHQoKVxuICAgICAgcmV0dXJuIHRoYXQub25TdWJtaXQoKVxuICAgIH0pO1xuICB9XG5cbiAgcHVibGljIGdldERlZmF1bHRzKCk6IEZpbHRlckZvcm1WYWx1ZXMge1xuICAgIGNvbnN0IHZhbHVlczogRmlsdGVyRm9ybVZhbHVlcyA9IHt9XG5cbiAgICB2YWx1ZXNbJ2RhdGUnXSA9IChuZXcgZGF0ZXRpbWUuRGF0ZVRpbWUpLnRvSFRNTERhdGVTdHJpbmcoKVxuXG4gICAgY29uc3Qgd29ya3NwYWNlSWQgPSB0aGlzLmxvY2FsU3RvcmFnZS5nZXQoJ3RvZ2dsLXdvcmtzcGFjZS1pZCcpXG4gICAgaWYgKHdvcmtzcGFjZUlkKSB7XG4gICAgICB2YWx1ZXNbJ3RvZ2dsLXdvcmtzcGFjZS1pZCddID0gcGFyc2VJbnQod29ya3NwYWNlSWQgYXMgc3RyaW5nKVxuICAgIH1cblxuICAgIGNvbnN0IGRlZmF1bHRBY3Rpdml0eUlkID0gdGhpcy5sb2NhbFN0b3JhZ2UuZ2V0KCdkZWZhdWx0LWFjdGl2aXR5LWlkJylcbiAgICBpZiAoZGVmYXVsdEFjdGl2aXR5SWQpIHtcbiAgICAgIHZhbHVlc1snZGVmYXVsdC1hY3Rpdml0eS1pZCddID0gcGFyc2VJbnQoZGVmYXVsdEFjdGl2aXR5SWQgYXMgc3RyaW5nKVxuICAgIH1cblxuICAgIGNvbnN0IHJvdW5kaW5nVmFsdWUgPSB0aGlzLmxvY2FsU3RvcmFnZS5nZXQoJ3JvdW5kaW5nLXZhbHVlJykgYXMgc3RyaW5nIHx8ICcwJ1xuICAgIHZhbHVlc1sncm91bmRpbmctdmFsdWUnXSA9IHBhcnNlSW50KHJvdW5kaW5nVmFsdWUpXG5cbiAgICBjb25zdCByb3VuZGluZ01ldGhvZCA9IHRoaXMubG9jYWxTdG9yYWdlLmdldCgncm91bmRpbmctbWV0aG9kJykgYXMgZGF0ZXRpbWUuRHVyYXRpb25Sb3VuZGluZ01ldGhvZFxuICAgIGlmIChyb3VuZGluZ01ldGhvZCkge1xuICAgICAgdmFsdWVzWydyb3VuZGluZy1tZXRob2QnXSA9IHJvdW5kaW5nTWV0aG9kIGFzIGRhdGV0aW1lLkR1cmF0aW9uUm91bmRpbmdNZXRob2RcbiAgICB9XG5cbiAgICByZXR1cm4gdmFsdWVzXG4gIH1cblxuICBwdWJsaWMgZ2V0VmFsdWVzKCk6IEZpbHRlckZvcm1WYWx1ZXMge1xuICAgIGNvbnN0IHZhbHVlczogRmlsdGVyRm9ybVZhbHVlcyA9IHt9XG5cbiAgICBjb25zdCAkZGVmYXVsdEFjdGl2aXR5SWQgPSAkKCdzZWxlY3QjZGVmYXVsdC1hY3Rpdml0eS1pZCcpXG4gICAgY29uc3QgZGVmYXVsdEFjdGl2aXR5SWQgPSAkZGVmYXVsdEFjdGl2aXR5SWQudmFsKCkgfHwgJGRlZmF1bHRBY3Rpdml0eUlkLmRhdGEoJ3NlbGVjdGVkJylcbiAgICBpZiAoZGVmYXVsdEFjdGl2aXR5SWQpIHtcbiAgICAgIHZhbHVlc1snZGVmYXVsdC1hY3Rpdml0eS1pZCddID0gcGFyc2VJbnQoZGVmYXVsdEFjdGl2aXR5SWQgYXMgc3RyaW5nKVxuICAgIH1cblxuICAgIGNvbnN0ICR0b2dnbFdvcmtzcGFjZUlkID0gJCgnc2VsZWN0I3RvZ2dsLXdvcmtzcGFjZS1pZCcpXG4gICAgY29uc3QgdG9nZ2xXb3Jrc3BhY2VJZCA9ICR0b2dnbFdvcmtzcGFjZUlkLnZhbCgpIHx8ICR0b2dnbFdvcmtzcGFjZUlkLmRhdGEoJ3NlbGVjdGVkJylcbiAgICBpZiAodG9nZ2xXb3Jrc3BhY2VJZCkge1xuICAgICAgdmFsdWVzWyd0b2dnbC13b3Jrc3BhY2UtaWQnXSA9IHRvZ2dsV29ya3NwYWNlSWRcbiAgICB9XG5cbiAgICBjb25zdCBzUm91bmRpbmdWYWx1ZSA9ICQoJ2lucHV0I3JvdW5kaW5nLXZhbHVlJykudmFsKCkgYXMgc3RyaW5nXG4gICAgY29uc3QgblJvdW5kaW5nVmFsdWUgPSBwYXJzZUludChzUm91bmRpbmdWYWx1ZSlcbiAgICBpZiAoc1JvdW5kaW5nVmFsdWUgJiYgIWlzTmFOKG5Sb3VuZGluZ1ZhbHVlKSkge1xuICAgICAgdmFsdWVzWydyb3VuZGluZy12YWx1ZSddID0gcGFyc2VJbnQoc1JvdW5kaW5nVmFsdWUpXG4gICAgfVxuXG4gICAgY29uc3Qgcm91bmRpbmdNZXRob2QgPSAkKCdzZWxlY3Qjcm91bmRpbmctbWV0aG9kJykudmFsKCkgYXMgZGF0ZXRpbWUuRHVyYXRpb25Sb3VuZGluZ01ldGhvZFxuICAgIGlmIChyb3VuZGluZ01ldGhvZCkge1xuICAgICAgdmFsdWVzWydyb3VuZGluZy1tZXRob2QnXSA9IHJvdW5kaW5nTWV0aG9kIGFzIGRhdGV0aW1lLkR1cmF0aW9uUm91bmRpbmdNZXRob2RcbiAgICB9XG5cbiAgICBjb25zdCBzRGF0ZTogc3RyaW5nID0gJCgnI2RhdGUnKS52YWwoKSBhcyBzdHJpbmdcbiAgICB0cnkge1xuICAgICAgZGF0ZXRpbWUuRGF0ZVRpbWUuZnJvbVN0cmluZyhzRGF0ZSlcbiAgICAgIHZhbHVlc1snZGF0ZSddID0gc0RhdGVcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICBjb25zb2xlLmVycm9yKGUpXG4gICAgfVxuXG4gICAgcmV0dXJuIHZhbHVlc1xuICB9XG5cbiAgcHVibGljIHNldFZhbHVlcyh2YWx1ZXM6IEZpbHRlckZvcm1WYWx1ZXMpIHtcbiAgICB0aGlzLmVsZW1lbnRcbiAgICAgIC5maW5kKCc6aW5wdXQnKVxuICAgICAgLmVhY2goZnVuY3Rpb24gKCkge1xuICAgICAgICBjb25zdCAkZmllbGQgPSAkKHRoaXMpXG4gICAgICAgIGNvbnN0IG5hbWUgPSAkZmllbGQuYXR0cignbmFtZScpIGFzIHN0cmluZ1xuXG4gICAgICAgIGlmICghbmFtZSkgcmV0dXJuXG5cbiAgICAgICAgc3dpdGNoIChuYW1lKSB7XG4gICAgICAgICAgY2FzZSAnZGF0ZSc6XG4gICAgICAgICAgICBpZiAoIXZhbHVlc1snZGF0ZSddKSByZXR1cm5cblxuICAgICAgICAgICAgJGZpZWxkLnZhbCh2YWx1ZXNbJ2RhdGUnXSBhcyBzdHJpbmcpXG4gICAgICAgICAgICBicmVha1xuXG4gICAgICAgICAgY2FzZSAnZGVmYXVsdC1hY3Rpdml0eS1pZCc6XG4gICAgICAgICAgICBpZiAoIXZhbHVlc1snZGVmYXVsdC1hY3Rpdml0eS1pZCddKSByZXR1cm5cblxuICAgICAgICAgICAgJGZpZWxkXG4gICAgICAgICAgICAgIC5kYXRhKCdzZWxlY3RlZCcsIHZhbHVlc1snZGVmYXVsdC1hY3Rpdml0eS1pZCddIGFzIG51bWJlcilcbiAgICAgICAgICAgICAgLnZhbCh2YWx1ZXNbJ2RlZmF1bHQtYWN0aXZpdHktaWQnXSBhcyBudW1iZXIpXG4gICAgICAgICAgICBicmVha1xuXG4gICAgICAgICAgY2FzZSAndG9nZ2wtd29ya3NwYWNlLWlkJzpcbiAgICAgICAgICAgIGlmICghdmFsdWVzWyd0b2dnbC13b3Jrc3BhY2UtaWQnXSkgcmV0dXJuXG5cbiAgICAgICAgICAgICRmaWVsZFxuICAgICAgICAgICAgICAuZGF0YSgnc2VsZWN0ZWQnLCB2YWx1ZXNbJ3RvZ2dsLXdvcmtzcGFjZS1pZCddIGFzIG51bWJlcilcbiAgICAgICAgICAgICAgLnZhbCh2YWx1ZXNbJ3RvZ2dsLXdvcmtzcGFjZS1pZCddIGFzIG51bWJlcilcbiAgICAgICAgICAgIGJyZWFrXG5cbiAgICAgICAgICBjYXNlICdyb3VuZGluZy1tZXRob2QnOlxuICAgICAgICAgICAgaWYgKCF2YWx1ZXNbJ3JvdW5kaW5nLW1ldGhvZCddKSByZXR1cm5cblxuICAgICAgICAgICAgJGZpZWxkLnZhbCh2YWx1ZXNbJ3JvdW5kaW5nLW1ldGhvZCddIGFzIHN0cmluZylcbiAgICAgICAgICAgIGJyZWFrXG5cbiAgICAgICAgICBjYXNlICdyb3VuZGluZy12YWx1ZSc6XG4gICAgICAgICAgICBpZiAoIXZhbHVlc1sncm91bmRpbmctdmFsdWUnXSkgcmV0dXJuXG5cbiAgICAgICAgICAgICRmaWVsZC52YWwodmFsdWVzWydyb3VuZGluZy12YWx1ZSddIGFzIG51bWJlcilcbiAgICAgICAgICAgIGJyZWFrXG5cbiAgICAgICAgICBkZWZhdWx0OlxuICAgICAgICAgICAgdGhyb3cgbmV3IEVycm9yKGBVbmV4cGVjdGVkIGZpZWxkOiAke25hbWV9YClcbiAgICAgICAgfVxuICAgICAgfSlcblxuICAgIHRoaXMudG9nZ2xlUm91bmRpbmdWYWx1ZSgpXG4gIH1cblxuICAvKipcbiAgICogU2hvd3MgdGhlIHJvdW5kaW5nIHZhbHVlIG9ubHkgd2hlbiBhIHJvdW5kaW5nIG1ldGhvZCBpcyBjaG9zZW4uXG4gICAqL1xuICBwcml2YXRlIHRvZ2dsZVJvdW5kaW5nVmFsdWUoKTogdm9pZCB7XG4gICAgY29uc3QgbWV0aG9kID0gdGhpcy5lbGVtZW50LmZpbmQoJyNyb3VuZGluZy1tZXRob2QnKS52YWwoKVxuICAgIHRoaXMuZWxlbWVudC5maW5kKCcucm91bmRpbmctdGV4dCwgI3JvdW5kaW5nLXZhbHVlJykucHJvcCgnaGlkZGVuJywgIW1ldGhvZClcbiAgfVxuXG4gIHB1YmxpYyByZXNldCh2YWx1ZXM6IEZpbHRlckZvcm1WYWx1ZXMgPSB7fSkge1xuICAgIGNvbnN0IGRlZmF1bHRzID0gdGhpcy5nZXREZWZhdWx0cygpXG5cbiAgICBpZiAoIXZhbHVlc1snZGF0ZSddKSB7XG4gICAgICB2YWx1ZXNbJ2RhdGUnXSA9IGRlZmF1bHRzWydkYXRlJ11cbiAgICB9XG5cbiAgICBpZiAoIXZhbHVlc1snZGVmYXVsdC1hY3Rpdml0eS1pZCddKSB7XG4gICAgICB2YWx1ZXNbJ2RlZmF1bHQtYWN0aXZpdHktaWQnXSA9IGRlZmF1bHRzWydkZWZhdWx0LWFjdGl2aXR5LWlkJ11cbiAgICB9XG5cbiAgICBpZiAoIXZhbHVlc1sndG9nZ2wtd29ya3NwYWNlLWlkJ10pIHtcbiAgICAgIHZhbHVlc1sndG9nZ2wtd29ya3NwYWNlLWlkJ10gPSBkZWZhdWx0c1sndG9nZ2wtd29ya3NwYWNlLWlkJ11cbiAgICB9XG5cbiAgICBpZiAoIXZhbHVlc1sncm91bmRpbmctbWV0aG9kJ10pIHtcbiAgICAgIHZhbHVlc1sncm91bmRpbmctbWV0aG9kJ10gPSBkZWZhdWx0c1sncm91bmRpbmctbWV0aG9kJ11cbiAgICB9XG5cbiAgICBpZiAoIXZhbHVlc1sncm91bmRpbmctdmFsdWUnXSkge1xuICAgICAgdmFsdWVzWydyb3VuZGluZy12YWx1ZSddID0gZGVmYXVsdHNbJ3JvdW5kaW5nLXZhbHVlJ11cbiAgICB9XG5cbiAgICB0aGlzLmVsZW1lbnQuZmluZCgnOmlucHV0JykudmFsKCcnKVxuICAgIHRoaXMuc2V0VmFsdWVzKHZhbHVlcylcbiAgICB0aGlzLm9uU3VibWl0KClcbiAgfVxuXG4gIHB1YmxpYyBvblN1Ym1pdCgpIHtcbiAgICB0aGlzLmV2ZW50TWFuYWdlci50cmlnZ2VyKCdwcmVTdWJtaXQnKVxuICAgIGNvbnN0IHZhbHVlcyA9IHRoaXMuZ2V0VmFsdWVzKClcblxuICAgIGlmICghdmFsdWVzWydkYXRlJ10pIHtcbiAgICAgIHRoaXMuZWxlbWVudC5maW5kKCcjZGF0ZScpLnRyaWdnZXIoJ2ZvY3VzJylcbiAgICAgIHJldHVybiBmYWxzZVxuICAgIH1cblxuICAgIC8vIFN0b3JlIGRhdGUgYW5kIHVwZGF0ZSBVUkwgaGFzaC5cbiAgICBjb25zdCBvRGF0ZSA9IGRhdGV0aW1lLkRhdGVUaW1lLmZyb21TdHJpbmcodmFsdWVzWydkYXRlJ10pXG4gICAgaWYgKCFvRGF0ZSkge1xuICAgICAgZmxhc2guZXJyb3IodCgndDJyLmVycm9yLmRhdGVfaW52YWxpZCcpKVxuICAgICAgdGhpcy5lbGVtZW50LmZpbmQoJyNkYXRlJykudHJpZ2dlcignZm9jdXMnKVxuICAgICAgcmV0dXJuIGZhbHNlXG4gICAgfVxuXG4gICAgdGhpcy5sb2NhbFN0b3JhZ2Uuc2V0KCdkZWZhdWx0LWFjdGl2aXR5LWlkJywgdmFsdWVzWydkZWZhdWx0LWFjdGl2aXR5LWlkJ10pXG4gICAgdGhpcy5sb2NhbFN0b3JhZ2Uuc2V0KCd0b2dnbC13b3Jrc3BhY2UtaWQnLCB2YWx1ZXNbJ3RvZ2dsLXdvcmtzcGFjZS1pZCddKVxuICAgIHRoaXMubG9jYWxTdG9yYWdlLnNldCgncm91bmRpbmctdmFsdWUnLCB2YWx1ZXNbJ3JvdW5kaW5nLXZhbHVlJ10pXG4gICAgdGhpcy5sb2NhbFN0b3JhZ2Uuc2V0KCdyb3VuZGluZy1tZXRob2QnLCB2YWx1ZXNbJ3JvdW5kaW5nLW1ldGhvZCddKVxuXG4gICAgY29uc29sZS5pbmZvKCdGaWx0ZXIgdXBkYXRlZCcsIHZhbHVlcyk7XG5cbiAgICB3aW5kb3cubG9jYXRpb24uaGFzaCA9IG9EYXRlLnRvSFRNTERhdGVTdHJpbmcoKVxuICAgICQoJ2gyIC5kYXRlJykuaHRtbCgnKCcgKyBvRGF0ZS5kYXRlLnRvTG9jYWxlRGF0ZVN0cmluZygpICsgJyknKVxuXG4gICAgdGhpcy5ldmVudE1hbmFnZXIudHJpZ2dlcigncG9zdFN1Ym1pdCcpXG5cbiAgICByZXR1cm4gZmFsc2VcbiAgfVxufVxuXG4vKipcbiAqIFRoZSBSZWRtaW5lIHJlcG9ydCB0YWJsZS5cbiAqL1xuY2xhc3MgUmVkbWluZVJlcG9ydCB7XG4gIHJlYWRvbmx5IGVsZW1lbnQ6IEpRdWVyeTxIVE1MRWxlbWVudD5cbiAgcmVhZG9ubHkgbGFzdEltcG9ydGVkOiBKUXVlcnk8SFRNTEVsZW1lbnQ+XG4gIHN0YXRpYyBfaW5zdGFuY2U6IFJlZG1pbmVSZXBvcnQgfCBudWxsXG4gIHByaXZhdGUgZmlsdGVyRm9ybTogRmlsdGVyRm9ybVxuICBwcml2YXRlIHJlZG1pbmVBUEk6IFJlZG1pbmVBUElTZXJ2aWNlXG5cbiAgcHVibGljIGNvbnN0cnVjdG9yKGVsZW1lbnQ6IEhUTUxFbGVtZW50LCBmaWx0ZXJGb3JtOiBGaWx0ZXJGb3JtLCByZWRtaW5lQVBJOiBSZWRtaW5lQVBJU2VydmljZSkge1xuICAgIGNvbnN0IHRoYXQgPSB0aGlzXG4gICAgdGhpcy5lbGVtZW50ID0gJChlbGVtZW50KVxuICAgIHRoaXMubGFzdEltcG9ydGVkID0gJCgnI2xhc3QtaW1wb3J0ZWQnKVxuICAgIHRoaXMuZmlsdGVyRm9ybSA9IGZpbHRlckZvcm1cbiAgICB0aGlzLnJlZG1pbmVBUEkgPSByZWRtaW5lQVBJXG5cbiAgICB0aGlzLmZpbHRlckZvcm0uZXZlbnRNYW5hZ2VyLm9uKCdwb3N0U3VibWl0JywgZnVuY3Rpb24oKSB7XG4gICAgICB0aGF0LnVwZGF0ZSgpXG4gICAgfSlcbiAgfVxuXG4gIHB1YmxpYyB1cGRhdGUoKSB7XG4gICAgY29uc3QgdGhhdCA9IHRoaXNcblxuICAgIHRoaXMuc2hvd0xvYWRlcigpXG4gICAgdGhpcy5tYWtlRW1wdHkoKVxuXG4gICAgY29uc3Qgc0RhdGU6IHN0cmluZyA9IHRoaXMuZmlsdGVyRm9ybS5nZXRWYWx1ZXMoKVsnZGF0ZSddIGFzIHN0cmluZ1xuICAgIGNvbnN0IG9EYXRlID0gZGF0ZXRpbWUuRGF0ZVRpbWUuZnJvbVN0cmluZyhzRGF0ZSlcblxuICAgIHRoaXMudXBkYXRlTGluayhvRGF0ZSlcbiAgICB0aGlzLnVwZGF0ZUxhc3RJbXBvcnREYXRlKClcblxuICAgIGNvbnN0IHF1ZXJ5ID0geyBmcm9tOiBvRGF0ZSwgdGlsbDogb0RhdGUgfVxuICAgIHRoaXMucmVkbWluZUFQSS5nZXRUaW1lRW50cmllcyhxdWVyeSwgKGVudHJpZXM6IG1vZGVscy5UaW1lRW50cnlbXSB8IG51bGwpID0+IHtcbiAgICAgIGlmIChlbnRyaWVzID09PSBudWxsKSB7XG4gICAgICAgIGVudHJpZXMgPSBbXVxuICAgICAgfVxuXG4gICAgICBpZiAoZW50cmllcy5sZW5ndGggPT09IDApIHtcbiAgICAgICAgdGhhdC5zaG93RW1wdHlNZXNzYWdlKClcbiAgICAgIH1cblxuICAgICAgZm9yIChjb25zdCB0aW1lX2VudHJ5IG9mIGVudHJpZXMpIHtcbiAgICAgICAgY29uc3QgbWFya3VwID0gcmVuZGVyZXJzLnJlbmRlclJlZG1pbmVSb3codGltZV9lbnRyeSlcbiAgICAgICAgdGhhdC5lbGVtZW50LmZpbmQoJ3Rib2R5JykuYXBwZW5kKG1hcmt1cClcbiAgICAgIH1cblxuICAgICAgdGhhdC51cGRhdGVUb3RhbCgpXG4gICAgICB0aGF0LmhpZGVMb2FkZXIoKVxuICAgIH0pO1xuICB9XG5cbiAgLyoqXG4gICAqIFVwZGF0ZXMgdGhlIGxpbmsgdG8gdGhlIFJlZG1pbmUgcmVwb3J0IHBhZ2UuXG4gICAqXG4gICAqIEBwYXJhbSBkYXRlXG4gICAqICAgUmVwb3J0IGRhdGUuXG4gICAqL1xuICBwcml2YXRlIHVwZGF0ZUxpbmsoZGF0ZTogZGF0ZXRpbWUuRGF0ZVRpbWUpIHtcbiAgICBjb25zdCB1cmwgPSBgL3RpbWVfZW50cmllcz91dGY4PVx1MjcxMyZzZXRfZmlsdGVyPTEmc29ydD1zcGVudF9vbjpkZXNjJmZbXT1zcGVudF9vbiZvcFtzcGVudF9vbl09JTNEJnZbc3BlbnRfb25dW109WyR7ZGF0ZS50b0hUTUxEYXRlU3RyaW5nKCl9XSZmW109dXNlcl9pZCZvcFt1c2VyX2lkXT0lM0Qmdlt1c2VyX2lkXVtdPW1lJmNbXT1wcm9qZWN0JmNbXT1zcGVudF9vbiZjW109dXNlciZjW109YWN0aXZpdHkmY1tdPWlzc3VlJmNbXT1jb21tZW50cyZjW109aG91cnMmZ3JvdXBfYnk9c3BlbnRfb24mdFtdPWhvdXJzJnRbXT1gXG4gICAgJCgnI3JlZG1pbmUtcmVwb3J0LWxpbmsnKS5hdHRyKCdocmVmJywgdXJsKVxuICB9XG5cbiAgcHVibGljIHVwZGF0ZVRvdGFsKCkge1xuICAgIGNvbnN0IHRvdGFsID0gbmV3IGRhdGV0aW1lLkR1cmF0aW9uKClcblxuICAgIC8vIEl0ZXJhdGUgb3ZlciBhbGwgcm93cyBhbmQgYWRkIHRoZSBob3Vycy5cbiAgICB0aGlzLmVsZW1lbnQuZmluZCgndGJvZHkgdHIgLmhvdXJzJylcbiAgICAgIC5lYWNoKGZ1bmN0aW9uICgpIHtcbiAgICAgICAgY29uc3QgaG91cnMgPSAkKHRoaXMpLnRleHQoKS50cmltKCk7XG4gICAgICAgIGlmIChob3Vycy5sZW5ndGggPiAwKSB7XG4gICAgICAgICAgdG90YWwuYWRkKG5ldyBkYXRldGltZS5EdXJhdGlvbihob3VycykpO1xuICAgICAgICB9XG4gICAgICB9KVxuXG4gICAgdGhpcy5lbGVtZW50LmZpbmQoJ1tkYXRhLXByb3BlcnR5PVwidG90YWwtaG91cnNcIl0nKS5odG1sKHRvdGFsLmFzSEhNTSgpKTtcbiAgfVxuXG4gIC8qKlxuICAgKiBVcGRhdGVzIHRoZSBkYXRlIG9mIHRoZSBsYXRlc3QgdGltZSBlbnRyeSBvbiBSZWRtaW5lLlxuICAgKi9cbiAgcHVibGljIHVwZGF0ZUxhc3RJbXBvcnREYXRlKCkge1xuICAgIGNvbnN0IHRoYXQgPSB0aGlzXG5cbiAgICB0aGlzLmxhc3RJbXBvcnRlZFxuICAgICAgLmh0bWwoJyZuYnNwOycpXG4gICAgICAuYWRkQ2xhc3MoJ3Qyci1sb2FkaW5nJylcblxuICAgIHRoaXMucmVkbWluZUFQSS5nZXRMYXN0SW1wb3J0RGF0ZSgobGFzdEltcG9ydERhdGU6IGRhdGV0aW1lLkRhdGVUaW1lIHwgbnVsbCkgPT4ge1xuICAgICAgY29uc3Qgc0RhdGUgPSBsYXN0SW1wb3J0RGF0ZSA/IGxhc3RJbXBvcnREYXRlLmRhdGUudG9Mb2NhbGVEYXRlU3RyaW5nKCkgOiAnVW5rbm93bidcbiAgICAgIHRoYXQubGFzdEltcG9ydGVkLnRleHQoc0RhdGUpLnJlbW92ZUNsYXNzKCd0MnItbG9hZGluZycpXG4gICAgfSlcbiAgfVxuXG4gIHB1YmxpYyBzaG93RW1wdHlNZXNzYWdlKCkge1xuICAgIGNvbnN0IGNvbHNwYW4gPSB0aGlzLmVsZW1lbnQuZmluZCgndGhlYWQgdHI6Zmlyc3QgdGgnKS5sZW5ndGhcbiAgICBjb25zdCBtZXNzYWdlID0gdCgndDJyLmVycm9yLmxpc3RfZW1wdHknKVxuICAgIGNvbnN0IG1hcmt1cCA9IGA8dHI+PHRkIGNvbHNwYW49XCIke2NvbHNwYW59XCI+JHttZXNzYWdlfTwvdGQ+PC90cj5gXG4gICAgdGhpcy5lbGVtZW50LmZpbmQoJ3Rib2R5JykuaHRtbChtYXJrdXApO1xuICB9XG5cbiAgcHJpdmF0ZSBtYWtlRW1wdHkoKSB7XG4gICAgdGhpcy5lbGVtZW50LmZpbmQoJ3Rib2R5JykuaHRtbCgnJylcbiAgfVxuXG4gIHB1YmxpYyBzaG93TG9hZGVyKCkge1xuICAgIHRoaXMuZWxlbWVudC5hZGRDbGFzcygndDJyLWxvYWRpbmcnKVxuICB9XG5cbiAgcHVibGljIGhpZGVMb2FkZXIoKSB7XG4gICAgdGhpcy5lbGVtZW50LnJlbW92ZUNsYXNzKCd0MnItbG9hZGluZycpXG4gIH1cbn1cblxuY2xhc3MgVG9nZ2xSZXBvcnQge1xuICByZWFkb25seSBlbGVtZW50OiBKUXVlcnk8SFRNTEVsZW1lbnQ+XG4gIHJlYWRvbmx5IGNoZWNrQWxsOiBKUXVlcnk8SFRNTEVsZW1lbnQ+XG4gIHByaXZhdGUgZmlsdGVyRm9ybTogRmlsdGVyRm9ybVxuICBwcml2YXRlIHJlZG1pbmVBUEk6IFJlZG1pbmVBUElTZXJ2aWNlXG5cbiAgcHVibGljIGNvbnN0cnVjdG9yKGVsZW1lbnQ6IEhUTUxFbGVtZW50LCBmaWx0ZXJGb3JtOiBGaWx0ZXJGb3JtLCByZWRtaW5lQVBJOiBSZWRtaW5lQVBJU2VydmljZSkge1xuICAgIGNvbnN0IHRoYXQgPSB0aGlzXG4gICAgdGhpcy5lbGVtZW50ID0gJChlbGVtZW50KVxuICAgIHRoaXMuY2hlY2tBbGwgPSB0aGlzLmVsZW1lbnQuZmluZCgnaW5wdXQuY2hlY2stYWxsJylcbiAgICB0aGlzLmZpbHRlckZvcm0gPSBmaWx0ZXJGb3JtXG4gICAgdGhpcy5yZWRtaW5lQVBJID0gcmVkbWluZUFQSVxuXG4gICAgdGhpcy5maWx0ZXJGb3JtLmV2ZW50TWFuYWdlci5vbigncG9zdFN1Ym1pdCcsIGZ1bmN0aW9uKCkge1xuICAgICAgdGhhdC51cGRhdGUoKVxuICAgIH0pXG5cbiAgICB0aGlzLmNoZWNrQWxsXG4gICAgICAub24oJ2NoYW5nZScsKCkgPT4ge1xuICAgICAgICBjb25zdCBjaGVja2VkID0gJCh0aGF0LmNoZWNrQWxsKS5wcm9wKCdjaGVja2VkJylcbiAgICAgICAgdGhhdC5lbGVtZW50LmZpbmQoJ3Rib2R5IGlucHV0LmNiLWltcG9ydDplbmFibGVkJylcbiAgICAgICAgICAucHJvcCgnY2hlY2tlZCcsIGNoZWNrZWQpXG4gICAgICAgICAgLnRyaWdnZXIoJ2NoYW5nZScpXG4gICAgICB9KVxuICB9XG5cbiAgcHVibGljIHVwZGF0ZSgpIHtcbiAgICBjb25zdCB0aGF0ID0gdGhpc1xuICAgIGNvbnN0IGZpbHRlckZvcm1WYWx1ZXMgPSB0aGlzLmZpbHRlckZvcm0uZ2V0VmFsdWVzKClcblxuICAgIHRoaXMuc2hvd0xvYWRlcigpXG4gICAgdGhpcy5tYWtlRW1wdHkoKVxuXG4gICAgLy8gRGV0ZXJtaW5lIHJlcG9ydCBkYXRlLlxuICAgIGNvbnN0IHNEYXRlID0gZmlsdGVyRm9ybVZhbHVlc1snZGF0ZSddIGFzIHN0cmluZ1xuICAgIGNvbnN0IG9EYXRlID0gZGF0ZXRpbWUuRGF0ZVRpbWUuZnJvbVN0cmluZyhzRGF0ZSlcbiAgICBjb25zdCB3b3Jrc3BhY2VJZCA9IGZpbHRlckZvcm1WYWx1ZXNbJ3RvZ2dsLXdvcmtzcGFjZS1pZCddIGFzIG51bWJlciB8IG51bGxcblxuICAgIHRoaXMudXBkYXRlTGluayhvRGF0ZSwgd29ya3NwYWNlSWQpXG5cbiAgICAvLyBVbmNoZWNrIHRoZSBcImNoZWNrIGFsbFwiIGNoZWNrYm94LlxuICAgIHRoaXMuY2hlY2tBbGxcbiAgICAgIC5wcm9wKCdjaGVja2VkJywgZmFsc2UpXG4gICAgICAuYXR0cignZGlzYWJsZWQnLCAnZGlzYWJsZWQnKVxuXG4gICAgLy8gRmV0Y2ggdGltZSBlbnRyaWVzIGZyb20gVG9nZ2wuXG4gICAgY29uc3QgcXVlcnkgPSB7XG4gICAgICBmcm9tOiBkYXRldGltZS5EYXRlVGltZS5mcm9tU3RyaW5nKHNEYXRlICsgJyAwMDowMDowMCcpLFxuICAgICAgdGlsbDogZGF0ZXRpbWUuRGF0ZVRpbWUuZnJvbVN0cmluZyhzRGF0ZSArICcgMjM6NTk6NTknKSxcbiAgICAgIHdvcmtzcGFjZUlkOiB3b3Jrc3BhY2VJZFxuICAgIH1cbiAgICB0aGlzLnJlZG1pbmVBUEkuZ2V0VG9nZ2xUaW1lRW50cmllcyhxdWVyeSwgKGVudHJpZXM6IG1vZGVscy5LZXllZFRvZ2dsVGltZUVudHJ5Q29sbGVjdGlvbikgPT4ge1xuICAgICAgbGV0IHBlbmRpbmdFbnRyaWVzRXhpc3QgPSBmYWxzZVxuXG4gICAgICAvLyBQcmVwYXJlIHJvdW5kaW5nIHJ1bGVzLlxuICAgICAgY29uc3Qgcm91bmRpbmdWYWx1ZSA9IGZpbHRlckZvcm1WYWx1ZXNbJ3JvdW5kaW5nLXZhbHVlJ10gYXMgbnVtYmVyXG4gICAgICBjb25zdCByb3VuZGluZ01ldGhvZCA9IGZpbHRlckZvcm1WYWx1ZXNbJ3JvdW5kaW5nLW1ldGhvZCddIGFzIGRhdGV0aW1lLkR1cmF0aW9uUm91bmRpbmdNZXRob2RcblxuICAgICAgLy8gVE9ETzogVXNlIGVudHJpZXMubWFwKCkgaW5zdGVhZD9cbiAgICAgIGZvciAoY29uc3Qga2V5IGluIGVudHJpZXMpIHtcbiAgICAgICAgY29uc3QgZW50cnkgPSBlbnRyaWVzW2tleV1cblxuICAgICAgICBlbnRyeS5kdXJhdGlvbiA9IG5ldyBkYXRldGltZS5EdXJhdGlvbihNYXRoLm1heCgwLCBlbnRyeS5kdXJhdGlvbiBhcyBudW1iZXIpKVxuICAgICAgICBlbnRyeS5yb3VuZGVkRHVyYXRpb24gPSBuZXcgZGF0ZXRpbWUuRHVyYXRpb24oZW50cnkuZHVyYXRpb24uc2Vjb25kcylcblxuICAgICAgICAvLyBQcmVwYXJlIHJvdW5kZWQgZHVyYXRpb24gYXMgcGVyIHJvdW5kaW5nIHJ1bGVzLlxuICAgICAgICBpZiAocm91bmRpbmdNZXRob2QgJiYgcm91bmRpbmdWYWx1ZSA+IDApIHtcbiAgICAgICAgICBlbnRyeS5yb3VuZGVkRHVyYXRpb24ucm91bmRUbyhyb3VuZGluZ1ZhbHVlLCByb3VuZGluZ01ldGhvZClcbiAgICAgICAgfVxuICAgICAgICBlbHNlIHtcbiAgICAgICAgICBlbnRyeS5yb3VuZGVkRHVyYXRpb24ucm91bmRUbygxLCBkYXRldGltZS5EdXJhdGlvblJvdW5kaW5nTWV0aG9kLlJlZ3VsYXIpXG4gICAgICAgIH1cblxuICAgICAgICBlbnRyaWVzW2tleV0gPSBlbnRyeVxuICAgICAgfVxuXG4gICAgICBpZiAoT2JqZWN0LmtleXMoZW50cmllcykubGVuZ3RoID09PSAwKSB7XG4gICAgICAgIHRoaXMuc2hvd0VtcHR5TWVzc2FnZSgpXG4gICAgICB9XG5cbiAgICAgIC8vIERpc3BsYXkgZW50cmllcyB0aGF0IGFyZSBydW5uaW5nIGF0IHRoZSBtb21lbnQuXG4gICAgICBmb3IgKGNvbnN0IGtleSBpbiBlbnRyaWVzKSB7XG4gICAgICAgIGNvbnN0IGVudHJ5ID0gZW50cmllc1trZXldO1xuICAgICAgICBpZiAoZW50cnkuc3RhdHVzID09PSAncnVubmluZycpIHtcbiAgICAgICAgICBjb25zdCAkdHIgPSByZW5kZXJlcnMucmVuZGVyVG9nZ2xSb3coZW50cnkpO1xuICAgICAgICAgIHRoYXQuZWxlbWVudC5maW5kKCd0Ym9keScpLmFwcGVuZCgkdHIpO1xuICAgICAgICAgIGRlbGV0ZSBlbnRyaWVzW2tleV07XG4gICAgICAgIH1cbiAgICAgIH1cblxuICAgICAgY29uc3Qgc0RlZmF1bHRBY3Rpdml0eUlkID0gZmlsdGVyRm9ybVZhbHVlc1snZGVmYXVsdC1hY3Rpdml0eS1pZCddXG4gICAgICAgID8gZmlsdGVyRm9ybVZhbHVlc1snZGVmYXVsdC1hY3Rpdml0eS1pZCddLnRvU3RyaW5nKCkgOiAnJ1xuXG4gICAgICAvLyBEaXNwbGF5IGVudHJpZXMgZWxpZ2libGUgZm9yIGltcG9ydC5cbiAgICAgIGZvciAoY29uc3Qga2V5IGluIGVudHJpZXMpIHtcbiAgICAgICAgY29uc3QgZW50cnkgPSBlbnRyaWVzW2tleV07XG4gICAgICAgIGlmIChlbnRyeS5zdGF0dXMgPT09ICdwZW5kaW5nJyAmJiBlbnRyeS5lcnJvcnMubGVuZ3RoID09PSAwKSB7XG4gICAgICAgICAgY29uc3QgJHRyID0gcmVuZGVyZXJzLnJlbmRlclRvZ2dsUm93KGVudHJ5KTtcbiAgICAgICAgICB0aGF0LmVsZW1lbnQuZmluZCgndGJvZHknKS5hcHBlbmQoJHRyKTtcbiAgICAgICAgICBwZW5kaW5nRW50cmllc0V4aXN0ID0gdHJ1ZVxuXG4gICAgICAgICAgJHRyLmZpbmQoJ2lucHV0W2RhdGEtcHJvcGVydHk9aG91cnNdJylcbiAgICAgICAgICAgIC5vbignaW5wdXQgY2hhbmdlJywgKCkgPT4ge1xuICAgICAgICAgICAgICB0aGF0LnVwZGF0ZVRvdGFsKClcbiAgICAgICAgICAgIH0pXG5cbiAgICAgICAgICAkdHIuZmluZCgnc2VsZWN0W2RhdGEtcHJvcGVydHk9YWN0aXZpdHlfaWRdJylcbiAgICAgICAgICAgIC5hdHRyKCdkYXRhLXNlbGVjdGVkJywgc0RlZmF1bHRBY3Rpdml0eUlkKVxuXG4gICAgICAgICAgJHRyLmZpbmQoJy5jYi1pbXBvcnQnKVxuICAgICAgICAgICAgLm9uKCdjaGFuZ2UnLCAoKSA9PiB7XG4gICAgICAgICAgICAgIHRoYXQudXBkYXRlVG90YWwoKVxuICAgICAgICAgICAgfSlcbiAgICAgICAgfVxuICAgICAgfVxuXG4gICAgICAvLyBEaXNwbGF5IGVudHJpZXMgbm90IGVsaWdpYmxlIGZvciBpbXBvcnQuXG4gICAgICBmb3IgKGNvbnN0IGtleSBpbiBlbnRyaWVzKSB7XG4gICAgICAgIGNvbnN0IGVudHJ5ID0gZW50cmllc1trZXldO1xuICAgICAgICBpZiAoZW50cnkuc3RhdHVzID09PSAncGVuZGluZycgJiYgZW50cnkuZXJyb3JzLmxlbmd0aCA+IDApIHtcbiAgICAgICAgICBjb25zdCAkdHIgPSByZW5kZXJlcnMucmVuZGVyVG9nZ2xSb3coZW50cnkpO1xuICAgICAgICAgIHRoYXQuZWxlbWVudC5maW5kKCd0Ym9keScpLmFwcGVuZCgkdHIpO1xuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIC8vIERpc3BsYXkgZW50cmllcyB3aGljaCBhcmUgYWxyZWFkeSBpbXBvcnQuXG4gICAgICBmb3IgKGNvbnN0IGtleSBpbiBlbnRyaWVzKSB7XG4gICAgICAgIGNvbnN0IGVudHJ5ID0gZW50cmllc1trZXldO1xuICAgICAgICBpZiAoZW50cnkuc3RhdHVzID09PSAnaW1wb3J0ZWQnKSB7XG4gICAgICAgICAgY29uc3QgJHRyID0gcmVuZGVyZXJzLnJlbmRlclRvZ2dsUm93KGVudHJ5KTtcbiAgICAgICAgICB0aGF0LmVsZW1lbnQuZmluZCgndGJvZHknKS5hcHBlbmQoJHRyKTtcbiAgICAgICAgfVxuICAgICAgfVxuXG4gICAgICB0aGF0LnVwZGF0ZVRvdGFsKClcbiAgICAgIHdpZGdldC5pbml0aWFsaXplKHRoYXQuZWxlbWVudFswXSlcbiAgICAgIHRoYXQuaGlkZUxvYWRlcigpXG5cbiAgICAgIGlmICghcGVuZGluZ0VudHJpZXNFeGlzdCkge1xuICAgICAgICByZXR1cm5cbiAgICAgIH1cblxuICAgICAgdGhhdC5jaGVja0FsbC5yZW1vdmVBdHRyKCdkaXNhYmxlZCcpXG5cbiAgICAgIC8vIElmIHRoZSB1cGRhdGUgd2FzIHRyaWdnZXJlZCBmcm9tIHRoZSBmaWx0ZXIgZm9ybSwgdGhlbiBmb2N1cyB0aGVcbiAgICAgIC8vIFwiY2hlY2stYWxsXCIgYnV0dG9uIHRvIGFsbG93IGVhc2llciBrZXlib2FyZCBuYXZpZ2F0aW9uLlxuICAgICAgaWYgKHRoYXQuZmlsdGVyRm9ybS5lbGVtZW50LmhhcygnOmZvY3VzJykubGVuZ3RoID4gMCkge1xuICAgICAgICB0aGF0LmNoZWNrQWxsLnRyaWdnZXIoJ2ZvY3VzJylcbiAgICAgIH1cbiAgICB9KVxuICB9XG5cbiAgLyoqXG4gICAqIFVwZGF0ZXMgdGhlIGxpbmsgdG8gdGhlIFRvZ2dsIHJlcG9ydCBwYWdlLlxuICAgKlxuICAgKiBAcGFyYW0gZGF0ZVxuICAgKiAgIFJlcG9ydCBkYXRlLlxuICAgKiBAcGFyYW0gd29ya3NwYWNlSWRcbiAgICogICBUb2dnbCB3b3Jrc3BhY2UgSUQuXG4gICAqL1xuICBwcml2YXRlIHVwZGF0ZUxpbmsoZGF0ZTogZGF0ZXRpbWUuRGF0ZVRpbWUsIHdvcmtzcGFjZUlkOiBudW1iZXIgfCBudWxsKSB7XG4gICAgd29ya3NwYWNlSWQgPSB3b3Jrc3BhY2VJZCB8fCAwXG4gICAgY29uc3QgdXJsID0gYGh0dHBzOi8vdHJhY2sudG9nZ2wuY29tL3JlcG9ydHMvc3VtbWFyeS8ke3dvcmtzcGFjZUlkfS9mcm9tLyR7ZGF0ZS50b0hUTUxEYXRlU3RyaW5nKCl9L3RvLyR7ZGF0ZS50b0hUTUxEYXRlU3RyaW5nKCl9YFxuICAgICQoJyN0b2dnbC1yZXBvcnQtbGluaycpLmF0dHIoJ2hyZWYnLCB1cmwpXG4gIH1cblxuICAvKipcbiAgICogVXBkYXRlcyB0aGUgdG90YWwgaW4gdGhlIFJlZG1pbmUgcmVwb3J0IGZvb3Rlci5cbiAgICovXG4gIHByaXZhdGUgdXBkYXRlVG90YWwoKSB7XG4gICAgY29uc3QgdG90YWwgPSBuZXcgZGF0ZXRpbWUuRHVyYXRpb24oKVxuXG4gICAgLy8gSXRlcmF0ZSBvdmVyIGFsbCByb3dzIGFuZCBhZGQgdGhlIGhvdXJzLlxuICAgIHRoaXMuZWxlbWVudC5maW5kKCd0Ym9keSB0cicpLmVhY2goZnVuY3Rpb24gKCkge1xuICAgICAgY29uc3QgJHRyID0gJCh0aGlzKVxuICAgICAgY29uc3QgZHVyID0gbmV3IGRhdGV0aW1lLkR1cmF0aW9uKClcblxuICAgICAgLy8gSWdub3JlIGVycm9uZW91cyByb3dzLlxuICAgICAgaWYgKCR0ci5oYXNDbGFzcygndDJyLWVycm9yJykpIHtcbiAgICAgICAgcmV0dXJuXG4gICAgICB9XG5cbiAgICAgIC8vIElnbm9yZSB1bmNoZWNrZWQgcm93cy5cbiAgICAgIGlmICghJHRyLmZpbmQoJy5jYi1pbXBvcnQnKS5pcygnOmNoZWNrZWQnKSkge1xuICAgICAgICByZXR1cm5cbiAgICAgIH1cblxuICAgICAgLy8gUGFyc2UgdGhlIGlucHV0IGFzIHRpbWUgYW5kIGFkZCBpdCB0byB0aGUgdG90YWwuXG4gICAgICBjb25zdCBob3VycyA9ICR0ci5maW5kKCdbZGF0YS1wcm9wZXJ0eT1cImhvdXJzXCJdJykudmFsKCkgYXMgc3RyaW5nXG4gICAgICB0cnkge1xuICAgICAgICAvLyBBc3N1bWUgdGltZSB0byBiZSBob3VycyBhbmQgbWludXRlcy5cbiAgICAgICAgZHVyLnNldEhITU0oaG91cnMpO1xuICAgICAgICB0b3RhbC5hZGQoZHVyKTtcbiAgICAgIH0gY2F0Y2goZSkge1xuICAgICAgICBjb25zb2xlLmVycm9yKGUpO1xuICAgICAgfVxuICAgIH0pXG5cbiAgICB0aGlzLmVsZW1lbnQuZmluZCgnW2RhdGEtcHJvcGVydHk9XCJ0b3RhbC1ob3Vyc1wiXScpLmh0bWwodG90YWwuYXNISE1NKCkpXG4gIH1cblxuICBwdWJsaWMgc2hvd0VtcHR5TWVzc2FnZSgpIHtcbiAgICBjb25zdCBjb2xzcGFuID0gdGhpcy5lbGVtZW50LmZpbmQoJ3RoZWFkIHRyOmZpcnN0IHRoJykubGVuZ3RoXG4gICAgY29uc3QgbWVzc2FnZSA9IHQoJ3Qyci5lcnJvci5saXN0X2VtcHR5JylcbiAgICBjb25zdCBtYXJrdXAgPSBgPHRyPjx0ZCBjb2xzcGFuPVwiJHtjb2xzcGFufVwiPiR7bWVzc2FnZX08L3RkPjwvdHI+YFxuICAgIHRoaXMuZWxlbWVudC5maW5kKCd0Ym9keScpLmh0bWwobWFya3VwKTtcbiAgfVxuXG4gIHByaXZhdGUgbWFrZUVtcHR5KCkge1xuICAgIHRoaXMuZWxlbWVudC5maW5kKCd0Ym9keScpLmh0bWwoJycpXG4gIH1cblxuICBwdWJsaWMgc2hvd0xvYWRlcigpIHtcbiAgICB0aGlzLmVsZW1lbnQuYWRkQ2xhc3MoJ3Qyci1sb2FkaW5nJylcbiAgfVxuXG4gIHB1YmxpYyBoaWRlTG9hZGVyKCkge1xuICAgIHRoaXMuZWxlbWVudC5yZW1vdmVDbGFzcygndDJyLWxvYWRpbmcnKVxuICB9XG59XG5cbmNsYXNzIEFwcGxpY2F0aW9uIHtcblxuICAvKipcbiAgICogQnJvd3NlciBzdG9yYWdlLlxuICAgKi9cbiAgcmVhZG9ubHkgbG9jYWxTdG9yYWdlOiBMb2NhbFN0b3JhZ2VcblxuICByZWFkb25seSByZWRtaW5lQVBJOiBSZWRtaW5lQVBJU2VydmljZVxuXG4gIC8qKlxuICAgKiBUaGUgZm9ybSBjb250YWluaW5nIGZpbHRlcnMgYW5kIG9wdGlvbnMuXG4gICAqL1xuICByZWFkb25seSBmaWx0ZXJGb3JtOiBGaWx0ZXJGb3JtXG5cbiAgLyoqXG4gICAqIFRoZSBmb3JtIGNvbnRhaW5pbmcgdGhlIFwiaW1wb3J0IHRvIHJlZG1pbmVcIiBidXR0b24uXG4gICAqL1xuICByZWFkb25seSBpbXBvcnRGb3JtOiBJbXBvcnRGb3JtXG5cbiAgLyoqXG4gICAqIFRoZSB0YWJsZSBjb250YWluaW5nIFJlZG1pbmUgdGltZSBlbnRyaWVzLlxuICAgKi9cbiAgcmVhZG9ubHkgcmVkbWluZVJlcG9ydDogUmVkbWluZVJlcG9ydFxuXG4gIC8qKlxuICAgKiBUaGUgdGFibGUgY29udGFpbmluZyBUb2dnbCB0aW1lIGVudHJpZXMuXG4gICAqL1xuICByZWFkb25seSB0b2dnbFJlcG9ydDogVG9nZ2xSZXBvcnRcblxuICBzdGF0aWMgX2luc3RhbmNlPzogQXBwbGljYXRpb25cblxuICBwdWJsaWMgY29uc3RydWN0b3IoXG4gICAgcmVkbWluZUFQSTogUmVkbWluZUFQSVNlcnZpY2UsXG4gICAgbG9jYWxTdG9yYWdlOiBMb2NhbFN0b3JhZ2UgfCB1bmRlZmluZWQgPSB1bmRlZmluZWQsXG4gICAgZmlsdGVyRm9ybTogRmlsdGVyRm9ybSB8IHVuZGVmaW5lZCA9IHVuZGVmaW5lZCxcbiAgICByZWRtaW5lUmVwb3J0OiBSZWRtaW5lUmVwb3J0IHwgdW5kZWZpbmVkID0gdW5kZWZpbmVkLFxuICAgIHRvZ2dsUmVwb3J0OiBUb2dnbFJlcG9ydCB8IHVuZGVmaW5lZCA9IHVuZGVmaW5lZCxcbiAgICBpbXBvcnRGb3JtOiBJbXBvcnRGb3JtIHwgdW5kZWZpbmVkID0gdW5kZWZpbmVkXG4gICkge1xuICAgIHRoaXMucmVkbWluZUFQSSA9IHJlZG1pbmVBUElcbiAgICB0aGlzLmxvY2FsU3RvcmFnZSA9IGxvY2FsU3RvcmFnZSB8fCBuZXcgTG9jYWxTdG9yYWdlKCd0b2dnbDJyZWRtaW5lLicpXG4gICAgdGhpcy5maWx0ZXJGb3JtID0gZmlsdGVyRm9ybSB8fCBuZXcgRmlsdGVyRm9ybShcbiAgICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdmaWx0ZXItZm9ybScpIGFzIEhUTUxFbGVtZW50LFxuICAgICAgdGhpcy5sb2NhbFN0b3JhZ2VcbiAgICApXG4gICAgdGhpcy5yZWRtaW5lUmVwb3J0ID0gcmVkbWluZVJlcG9ydCB8fCBuZXcgUmVkbWluZVJlcG9ydChcbiAgICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdyZWRtaW5lLXJlcG9ydCcpIGFzIEhUTUxFbGVtZW50LFxuICAgICAgdGhpcy5maWx0ZXJGb3JtLFxuICAgICAgdGhpcy5yZWRtaW5lQVBJXG4gICAgKVxuICAgIHRoaXMudG9nZ2xSZXBvcnQgPSB0b2dnbFJlcG9ydCB8fCBuZXcgVG9nZ2xSZXBvcnQoXG4gICAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndG9nZ2wtcmVwb3J0JykgYXMgSFRNTEVsZW1lbnQsXG4gICAgICB0aGlzLmZpbHRlckZvcm0sXG4gICAgICB0aGlzLnJlZG1pbmVBUElcbiAgICApXG4gICAgdGhpcy5pbXBvcnRGb3JtID0gaW1wb3J0Rm9ybSB8fCBuZXcgSW1wb3J0Rm9ybShcbiAgICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdpbXBvcnQtZm9ybScpIGFzIEhUTUxFbGVtZW50LFxuICAgICAgdGhpcy5maWx0ZXJGb3JtLFxuICAgICAgdGhpcy5yZWRtaW5lQVBJLFxuICAgICAgdGhpcy5yZWRtaW5lUmVwb3J0LFxuICAgICAgdGhpcy50b2dnbFJlcG9ydFxuICAgIClcbiAgfVxuXG4gIHN0YXRpYyBpbnN0YW5jZSgpOiBBcHBsaWNhdGlvbiB7XG4gICAgaWYgKCFBcHBsaWNhdGlvbi5faW5zdGFuY2UpIHtcbiAgICAgIEFwcGxpY2F0aW9uLl9pbnN0YW5jZSA9IG5ldyBBcHBsaWNhdGlvbihcbiAgICAgICAgbmV3IFJlZG1pbmVBUElTZXJ2aWNlKFQyUl9SRURNSU5FX0FQSV9LRVkpXG4gICAgICApXG4gICAgfVxuXG4gICAgcmV0dXJuIEFwcGxpY2F0aW9uLl9pbnN0YW5jZSBhcyBBcHBsaWNhdGlvblxuICB9XG5cbiAgcHVibGljIGluaXRpYWxpemUoKSB7XG4gICAgdGhpcy5maWx0ZXJGb3JtLnJlc2V0KHsgZGF0ZTogdXRpbHMuZ2V0RGF0ZUZyb21Mb2NhdGlvbkhhc2goKSB9KVxuICB9XG5cbn1cblxuLyoqXG4gKiBFeGVjdXRlIHRoZSBUb2dnbDJSZWRtaW5lIGFwcGxpY2F0aW9uLlxuICovXG4kKCgpID0+IHtcbiAgd2lkZ2V0LmluaXRpYWxpemUoKVxuICBBcHBsaWNhdGlvbi5pbnN0YW5jZSgpLmluaXRpYWxpemUoKVxufSlcbiJdLAogICJtYXBwaW5ncyI6ICI7QUFLTyxJQUFNLGVBQU4sTUFBbUI7QUFBQSxFQUd4QixZQUFZLFFBQWdCO0FBQzFCLFNBQUssVUFBVTtBQUVmLFFBQUksT0FBTyxPQUFPLGNBQWMsTUFBTSxhQUFhO0FBQ2pELFlBQU0sSUFBSSxNQUFNLHVDQUF1QztBQUFBLElBQ3pEO0FBQUEsRUFDRjtBQUFBLEVBRUEsSUFBSSxTQUFpQjtBQUNuQixXQUFPLEtBQUs7QUFBQSxFQUNkO0FBQUEsRUFFQSxJQUFVLEtBQWEsV0FBNkIsUUFBc0M7QUFDeEYsVUFBTSxRQUFRLE9BQU8sYUFBYSxRQUFRLEtBQUssU0FBUyxHQUFHO0FBQzNELFFBQUksVUFBVSxNQUFNO0FBQ2xCLGFBQU87QUFBQSxJQUNUO0FBRUEsV0FBTztBQUFBLEVBQ1Q7QUFBQSxFQUVBLElBQVUsS0FBYSxPQUFtQjtBQUN4QyxRQUFJLFVBQVUsUUFBUSxPQUFPLFVBQVUsYUFBYTtBQUNsRCxhQUFPLEtBQUssT0FBTyxHQUFHO0FBQUEsSUFDeEI7QUFFQSxRQUFJO0FBQ0YsYUFBTyxhQUFhLFFBQVEsS0FBSyxTQUFTLEtBQU0sTUFBYyxTQUFTLENBQUM7QUFDeEUsYUFBTztBQUFBLElBQ1QsU0FBUSxHQUFHO0FBQ1QsY0FBUSxNQUFNLHFDQUFxQyxLQUFLO0FBQ3hELFlBQU0sSUFBSSxNQUFNLDJCQUEyQjtBQUFBLElBQzdDO0FBQUEsRUFDRjtBQUFBLEVBRUEsT0FBTyxLQUFrQjtBQUN2QixVQUFNLFFBQVEsS0FBSyxJQUFJLEdBQUc7QUFDMUIsV0FBTyxhQUFhLFdBQVcsS0FBSyxTQUFTLEdBQUc7QUFDaEQsV0FBTztBQUFBLEVBQ1Q7QUFDRjtBQU9PLElBQU0sbUJBQU4sTUFBdUI7QUFBQSxFQUU1QixjQUFjO0FBQ1osU0FBSyxPQUFPLENBQUM7QUFBQSxFQUNmO0FBQUEsRUFFQSxJQUFJLEtBQWEsV0FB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

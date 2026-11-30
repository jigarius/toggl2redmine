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
  el.innerHTML = label;
  el.dataset.t2rWidget = "Tooltip";
  el.classList.add("icon", `icon-${icon}`);
  if (description) {
    el.setAttribute("title", description);
  }
  return el;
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
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vYXNzZXRzLnNyYy9qYXZhc2NyaXB0cy90MnIvc3RvcmFnZS50cyIsICIuLi8uLi9hc3NldHMuc3JjL2phdmFzY3JpcHRzL3Qyci9pMThuLnRzIiwgIi4uLy4uL2Fzc2V0cy5zcmMvamF2YXNjcmlwdHMvdDJyL2RhdGV0aW1lLnRzIiwgIi4uLy4uL2Fzc2V0cy5zcmMvamF2YXNjcmlwdHMvdDJyL2ZsYXNoLnRzIiwgIi4uLy4uL2Fzc2V0cy5zcmMvamF2YXNjcmlwdHMvdDJyL3V0aWxzLnRzIiwgIi4uLy4uL2Fzc2V0cy5zcmMvamF2YXNjcmlwdHMvdDJyL3JlcXVlc3QudHMiLCAiLi4vLi4vYXNzZXRzLnNyYy9qYXZhc2NyaXB0cy90MnIvc2VydmljZXMudHMiLCAiLi4vLi4vYXNzZXRzLnNyYy9qYXZhc2NyaXB0cy90MnIvd2lkZ2V0cy50cyIsICIuLi8uLi9hc3NldHMuc3JjL2phdmFzY3JpcHRzL3Qyci9yZW5kZXJlcnMudHMiLCAiLi4vLi4vYXNzZXRzLnNyYy9qYXZhc2NyaXB0cy90MnIudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8qIGVzbGludCBAdHlwZXNjcmlwdC1lc2xpbnQvbm8tZXhwbGljaXQtYW55OiAwICovXG5cbi8qKlxuICogV3JhcHBlciBhcm91bmQgdGhlIGJyb3dzZXIncyBsb2NhbCBzdG9yYWdlLlxuICovXG5leHBvcnQgY2xhc3MgTG9jYWxTdG9yYWdlIHtcbiAgcHJpdmF0ZSByZWFkb25seSBfcHJlZml4OiBzdHJpbmdcblxuICBjb25zdHJ1Y3RvcihwcmVmaXg6IHN0cmluZykge1xuICAgIHRoaXMuX3ByZWZpeCA9IHByZWZpeFxuXG4gICAgaWYgKHR5cGVvZiB3aW5kb3dbJ2xvY2FsU3RvcmFnZSddID09PSAndW5kZWZpbmVkJykge1xuICAgICAgdGhyb3cgbmV3IEVycm9yKFwiTWlzc2luZyBicm93c2VyIGZlYXR1cmU6IGxvY2FsU3RvcmFnZVwiKTtcbiAgICB9XG4gIH1cblxuICBnZXQgcHJlZml4KCk6IHN0cmluZyB7XG4gICAgcmV0dXJuIHRoaXMuX3ByZWZpeFxuICB9XG5cbiAgZ2V0PFR5cGU+KGtleTogc3RyaW5nLCBmYWxsYmFjazogVHlwZSB8IHVuZGVmaW5lZCA9IHVuZGVmaW5lZCk6IHN0cmluZyB8IFR5cGUgfCB1bmRlZmluZWQge1xuICAgIGNvbnN0IHZhbHVlID0gd2luZG93LmxvY2FsU3RvcmFnZS5nZXRJdGVtKHRoaXMucHJlZml4ICsga2V5KVxuICAgIGlmICh2YWx1ZSAhPT0gbnVsbCkge1xuICAgICAgcmV0dXJuIHZhbHVlXG4gICAgfVxuXG4gICAgcmV0dXJuIGZhbGxiYWNrXG4gIH1cblxuICBzZXQ8VHlwZT4oa2V5OiBzdHJpbmcsIHZhbHVlOiBUeXBlKTogVHlwZSB7XG4gICAgaWYgKHZhbHVlID09PSBudWxsIHx8IHR5cGVvZiB2YWx1ZSA9PT0gJ3VuZGVmaW5lZCcpIHtcbiAgICAgIHJldHVybiB0aGlzLmRlbGV0ZShrZXkpXG4gICAgfVxuXG4gICAgdHJ5IHtcbiAgICAgIHdpbmRvdy5sb2NhbFN0b3JhZ2Uuc2V0SXRlbSh0aGlzLnByZWZpeCArIGtleSwgKHZhbHVlIGFzIGFueSkudG9TdHJpbmcoKSlcbiAgICAgIHJldHVybiB2YWx1ZTtcbiAgICB9IGNhdGNoKGUpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ1ZhbHVlIG5vdCByZXByZXNlbnRhYmxlIGFzIHN0cmluZycsIHZhbHVlKVxuICAgICAgdGhyb3cgbmV3IEVycm9yKCdWYWx1ZSBjb3VsZCBub3QgYmUgc3RvcmVkJylcbiAgICB9XG4gIH1cblxuICBkZWxldGUoa2V5OiBzdHJpbmcpOiBhbnkge1xuICAgIGNvbnN0IHZhbHVlID0gdGhpcy5nZXQoa2V5KVxuICAgIHdpbmRvdy5sb2NhbFN0b3JhZ2UucmVtb3ZlSXRlbSh0aGlzLnByZWZpeCArIGtleSlcbiAgICByZXR1cm4gdmFsdWVcbiAgfVxufVxuXG4vKipcbiAqIEEgc3RvcmFnZSBoYW5kbGVyIHRvIHN0b3JlIGRhdGEgaW4gdGVtcG9yYXJ5IG1lbW9yeS5cbiAqXG4gKiBBbGwgZGF0YSBpcyBsb3N0IHdoZW4gdGhlIHBhZ2UgaXMgcmVsb2FkZWRcbiAqL1xuZXhwb3J0IGNsYXNzIFRlbXBvcmFyeVN0b3JhZ2Uge1xuICBkYXRhOiBhbnlcbiAgY29uc3RydWN0b3IoKSB7XG4gICAgdGhpcy5kYXRhID0ge31cbiAgfVxuXG4gIGdldChrZXk6IHN0cmluZywgZmFsbGJhY2s6IGFueSA9IHVuZGVmaW5lZCk6IGFueSB7XG4gICAgaWYgKHR5cGVvZiB0aGlzLmRhdGFba2V5XSAhPT0gJ3VuZGVmaW5lZCcpIHtcbiAgICAgIHJldHVybiB0aGlzLmRhdGFba2V5XVxuICAgIH1cblxuICAgIHJldHVybiBmYWxsYmFja1xuICB9XG5cbiAgc2V0PFR5cGU+KGtleTogc3RyaW5nLCB2YWx1ZTogVHlwZSk6IFR5cGUge1xuICAgIGlmICh2YWx1ZSA9PT0gbnVsbCB8fCB0eXBlb2YgdmFsdWUgPT09ICd1bmRlZmluZWQnKSB7XG4gICAgICB0aGlzLmRlbGV0ZShrZXkpXG4gICAgICByZXR1cm4gdmFsdWVcbiAgICB9XG5cbiAgICB0aGlzLmRhdGFba2V5XSA9IHZhbHVlXG4gICAgcmV0dXJuIHRoaXMuZGF0YVtrZXldXG4gIH1cblxuICBkZWxldGUoa2V5OiBzdHJpbmcpOiBhbnkge1xuICAgIGNvbnN0IHZhbHVlID0gdGhpcy5nZXQoa2V5KVxuXG4gICAgaWYgKGtleSBpbiB0aGlzLmRhdGEpIHtcbiAgICAgIGRlbGV0ZSB0aGlzLmRhdGFba2V5XVxuICAgIH1cblxuICAgIHJldHVybiB2YWx1ZVxuICB9XG59XG4iLCAiaW50ZXJmYWNlIFN0cmluZ01hcCB7IFtpbmRleDpzdHJpbmddOiBzdHJpbmcgfVxuXG4vLyBVSSB0cmFuc2xhdGlvbnMuXG5kZWNsYXJlIGNvbnN0IFQyUl9UUkFOU0xBVElPTlM6IFN0cmluZ01hcFxuXG4vKipcbiAqIEVxdWl2YWxlbnQgb2YgSTE4bi50KCkuXG4gKlxuICogQHBhcmFtIHtzdHJpbmd9IGtleVxuICogICBTdHJpbmcgSUQuXG4gKiBAcGFyYW0ge3t9fSB2YXJzXG4gKiAgIEtleS12YWx1ZSBwYWlyIG9mIHZhcmlhYmxlcyB0byByZXBsYWNlLlxuICpcbiAqIEBleGFtcGxlXG4gKiAgIFQyUi50KCdoZWxsbycsIHsgbmFtZTogJ0p1bmlvcicgfSk7XG4gKlxuICogICBUaGlzIHJlcGxhY2VzICdAbmFtZScgd2l0aCAnSnVuaW9yJy5cbiAqXG4gKiBAcmV0dXJucyB7c3RyaW5nfVxuICogICBUcmFuc2xhdGVkIHN0cmluZyBpZiBhdmFpbGFibGUuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiB0cmFuc2xhdGUoa2V5OiBzdHJpbmcsIHZhcnM6IFN0cmluZ01hcCA9IHt9KTogc3RyaW5nIHtcbiAgaWYgKHR5cGVvZiBUMlJfVFJBTlNMQVRJT05TW2tleV0gPT09ICd1bmRlZmluZWQnKSB7XG4gICAgY29uc3QgbGFuZyA9ICQoJ2h0bWwnKS5hdHRyKCdsYW5nJykgfHwgJz8/J1xuICAgIHJldHVybiBgdHJhbnNsYXRpb24gbWlzc2luZzogJHtsYW5nfS4ke2tleX1gXG4gIH1cblxuICBsZXQgcmVzdWx0OiBzdHJpbmcgPSBUMlJfVFJBTlNMQVRJT05TW2tleV07XG4gIGZvciAoY29uc3QgbmFtZSBpbiB2YXJzKSB7XG4gICAgcmVzdWx0ID0gcmVzdWx0LnJlcGxhY2UoJ0AnICsgbmFtZSwgdmFyc1tuYW1lXSlcbiAgfVxuXG4gIHJldHVybiByZXN1bHQ7XG59XG4iLCAiLyoqXG4gKiBBIHdyYXBwZXIgZm9yIEphdmFTY3JpcHQncyBEYXRlIG9iamVjdC5cbiAqL1xuZXhwb3J0IGNsYXNzIERhdGVUaW1lIHtcblxuICByZWFkb25seSBkYXRlOiBEYXRlO1xuXG4gIGNvbnN0cnVjdG9yKGRhdGU6IERhdGUgfCB1bmRlZmluZWQgPSB1bmRlZmluZWQpIHtcbiAgICB0aGlzLmRhdGUgPSBkYXRlIHx8IG5ldyBEYXRlKClcbiAgfVxuXG4gIC8qKlxuICAgKiBGb3JtYXQgZGF0ZSBhcyBZWVlZLU1NLURELlxuICAgKlxuICAgKiBAcGFyYW0ge0RhdGV9IGRhdGVcbiAgICogICBBIGRhdGUuXG4gICAqXG4gICAqIEByZXR1cm5zIHtTdHJpbmd9XG4gICAqICAgSFRNTC1mcmllbmRseSBkYXRlLCBlLmcuIDIwMjEtMDItMjguXG4gICAqL1xuICB0b0hUTUxEYXRlU3RyaW5nKCk6IHN0cmluZyB7XG4gICAgY29uc3QgeXl5eSA9IHRoaXMuZGF0ZS5nZXRGdWxsWWVhcigpO1xuICAgIGNvbnN0IG1tID0gKHRoaXMuZGF0ZS5nZXRNb250aCgpICsgMSkudG9TdHJpbmcoKS5wYWRTdGFydCgyLCAnMCcpXG4gICAgY29uc3QgZGQgPSB0aGlzLmRhdGUuZ2V0RGF0ZSgpLnRvU3RyaW5nKCkucGFkU3RhcnQoMiwgJzAnKVxuXG4gICAgcmV0dXJuIGAke3l5eXl9LSR7bW19LSR7ZGR9YFxuICB9XG5cbiAgLyoqXG4gICAqIEZvcm1hdCBkYXRlIGluIElTTyBmb3JtYXQuXG4gICAqXG4gICAqIEV4YW1wbGU6IDIwMjEtMDgtMjhUMTA6MzI6NDMuMTQ0WlxuICAgKlxuICAgKiBAcGFyYW0gemVyb1RpbWVcbiAgICogICBXaGV0aGVyIHRpbWUgc2hvdWxkIGJlIHNldCB0byAwMDowMDowMC5cbiAgICovXG4gIHRvSVNPU3RyaW5nKHplcm9UaW1lID0gZmFsc2UpOiBzdHJpbmcge1xuICAgIGlmICghemVyb1RpbWUpIHtcbiAgICAgIHJldHVybiB0aGlzLmRhdGUudG9JU09TdHJpbmcoKVxuICAgIH1cblxuICAgIHJldHVybiB0aGlzLmRhdGUudG9JU09TdHJpbmcoKS5zcGxpdCgnVCcpWzBdICsgJ1QwMDowMDowMC4wMDBaJ1xuICB9XG5cbiAgLyoqXG4gICAqIENyZWF0ZXMgYW4gaW5zdGFuY2UgZnJvbSBhIGRhdGUgc3RyaW5nLlxuICAgKlxuICAgKiBAcGFyYW0ge3N0cmluZ30gZGF0ZVxuICAgKiAgIFRoZSBzdHJpbmcgdG8gcGFyc2UgYXMgYSBkYXRlLlxuICAgKlxuICAgKiBAcmV0dXJucyB7RGF0ZVRpbWV8dW5kZWZpbmVkfVxuICAgKiAgIFRoZSBkYXRlIGFzIGFuIG9iamVjdC5cbiAgICovXG4gIHN0YXRpYyBmcm9tU3RyaW5nKGRhdGU6IHN0cmluZyk6IERhdGVUaW1lIHtcbiAgICAvLyBEb24ndCB1c2UgRGF0ZS5wYXJzZSgpIGFzIGl0IHdvcmtzIGRpZmZlcmVudGx5IGRlcGVuZGluZyBvbiB0aGUgYnJvd3Nlci5cbiAgICBjb25zdCBkYXRlUGFydHM6IG51bWJlcltdID0gZGF0ZS5zcGxpdCgvW15cXGRdLykubWFwKChwYXJ0KSA9PiB7XG4gICAgICByZXR1cm4gcGFyc2VJbnQocGFydClcbiAgICB9KTtcblxuICAgIC8vIE11c3QgaGF2ZSBhdCBsZWFzdCB0aGUgXCJkYXRlXCIgcGFydC5cbiAgICBpZiAoZGF0ZVBhcnRzLmxlbmd0aCA8IDMpIHtcbiAgICAgIHRocm93IG5ldyBFcnJvcihgSW52YWxpZCBkYXRlOiAke2RhdGV9YClcbiAgICB9XG5cbiAgICAvLyBBc3N1bWUgdGltZSBwYXJ0cyB0byBiZSAwMCBpZiBub3QgZGVmaW5lZC5cbiAgICBmb3IgKGxldCBpID0gMzsgaSA8PSA2OyBpKyspIHtcbiAgICAgIGlmICh0eXBlb2YgZGF0ZVBhcnRzW2ldID09PSAndW5kZWZpbmVkJykge1xuICAgICAgICBkYXRlUGFydHNbaV0gPSAwO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIE5vIHBhcnQgb2YgdGhlIGRhdGUgY2FuIGJlIG5vbi1udW1lcmljLlxuICAgIGZvciAobGV0IGkgPSAxOyBpIDw9IDY7IGkrKykge1xuICAgICAgaWYgKGlzTmFOKGRhdGVQYXJ0c1tpXSkpIHRocm93IG5ldyBFcnJvcihgSW52YWxpZCBkYXRlOiAke2RhdGV9YClcbiAgICB9XG5cbiAgICBpZiAoZGF0ZVBhcnRzWzFdIDwgMSB8fCBkYXRlUGFydHNbMV0gPiAxMikge1xuICAgICAgdGhyb3cgbmV3IEVycm9yKGBJbnZhbGlkIGRhdGU6ICR7ZGF0ZX1gKVxuICAgIH1cblxuICAgIHRyeSB7XG4gICAgICByZXR1cm4gbmV3IERhdGVUaW1lKG5ldyBEYXRlKFxuICAgICAgICBkYXRlUGFydHNbMF0sXG4gICAgICAgIGRhdGVQYXJ0c1sxXSAtIDEsXG4gICAgICAgIGRhdGVQYXJ0c1syXSxcbiAgICAgICAgZGF0ZVBhcnRzWzNdLFxuICAgICAgICBkYXRlUGFydHNbNF0sXG4gICAgICAgIGRhdGVQYXJ0c1s1XSxcbiAgICAgICAgZGF0ZVBhcnRzWzZdXG4gICAgICApKTtcbiAgICB9IGNhdGNoKGUpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ0ludmFsaWQgZGF0ZScsIGRhdGUpXG4gICAgICB0aHJvdyBuZXcgRXJyb3IoYEludmFsaWQgZGF0ZTogJHtkYXRlfWApXG4gICAgfVxuICB9XG5cbn1cblxuZXhwb3J0IGVudW0gRHVyYXRpb25Sb3VuZGluZ01ldGhvZCB7XG4gIFVwID0gJ1UnLFxuICBEb3duID0gJ0QnLFxuICBSZWd1bGFyID0gJ1InXG59XG5cbi8qKlxuICogVG9nZ2wgdG8gUmVkbWluZSB0aW1lIGR1cmF0aW9uLlxuICpcbiAqIEBwYXJhbSB7c3RyaW5nfVxuICogICBBIGR1cmF0aW9uIGFzIGhoOm1tIG9yIHNlY29uZHMuXG4gKi9cbmV4cG9ydCBjbGFzcyBEdXJhdGlvbiB7XG5cbiAgLy8gTnVtYmVyIG9mIHNlY29uZHMgaW4gdGhlIGR1cmF0aW9uLlxuICBwcml2YXRlIF9zZWNvbmRzOiBudW1iZXI7XG5cbiAgLyoqXG4gICAqIENyZWF0ZXMgYSBEdXJhdGlvbiBvYmplY3QuXG4gICAqXG4gICAqIEBwYXJhbSBkdXJhdGlvbiBbT3B0aW9uYWxdIEEgZHVyYXRpb24uXG4gICAqXG4gICAqIEBleGFtcGxlIGQgPSBEdXJhdGlvbig5MClcbiAgICogQGV4YW1wbGUgZCA9IER1cmF0aW9uKCc5MCcpXG4gICAqIEBleGFtcGxlIGQgPSBEdXJhdGlvbignMTozMCcpXG4gICAqL1xuICBjb25zdHJ1Y3RvcihkdXJhdGlvbjogbnVtYmVyIHwgc3RyaW5nID0gMCkge1xuICAgIHRoaXMuX3NlY29uZHMgPSAwXG4gICAgZHVyYXRpb24gPSBkdXJhdGlvbiB8fCAwO1xuXG4gICAgaWYgKCdudW1iZXInID09PSB0eXBlb2YgZHVyYXRpb24pIHtcbiAgICAgIHRoaXMuc2Vjb25kcyA9IGR1cmF0aW9uO1xuICAgICAgcmV0dXJuXG4gICAgfVxuXG4gICAgaWYgKGR1cmF0aW9uLm1hdGNoKC9eXFxkKyQvKSkge1xuICAgICAgdGhpcy5zZWNvbmRzID0gcGFyc2VJbnQoZHVyYXRpb24pXG4gICAgICByZXR1cm5cbiAgICB9XG5cbiAgICB0cnkge1xuICAgICAgdGhpcy5zZXRISE1NKGR1cmF0aW9uKTtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICB0aHJvdyBuZXcgRXJyb3IoYFwiJHtkdXJhdGlvbn1cIiBpcyBub3QgYSBudW1iZXIgb3IgYW4gaGg6bW0gc3RyaW5nLmApXG4gICAgfVxuICB9XG5cbiAgZ2V0IGhvdXJzKCk6IG51bWJlciB7XG4gICAgcmV0dXJuIE1hdGguZmxvb3IodGhpcy5fc2Vjb25kcyAvIDM2MDApXG4gIH1cblxuICBnZXQgbWludXRlcygpOiBudW1iZXIge1xuICAgIHJldHVybiBNYXRoLmZsb29yKHRoaXMuX3NlY29uZHMgLyA2MClcbiAgfVxuXG4gIGdldCBzZWNvbmRzKCk6IG51bWJlciB7XG4gICAgcmV0dXJuIHRoaXMuX3NlY29uZHNcbiAgfVxuXG4gIHNldCBzZWNvbmRzKHZhbHVlOiBudW1iZXIpIHtcbiAgICBpZiAodmFsdWUgPCAwKSB7XG4gICAgICB0aHJvdyBuZXcgRXJyb3IoYFZhbHVlIGNhbm5vdCBiZSBuZWdhdGl2ZTogJHt2YWx1ZX1gKVxuICAgIH1cblxuICAgIHRoaXMuX3NlY29uZHMgPSB2YWx1ZVxuICB9XG5cbiAgLyoqXG4gICAqIFNldHMgZHVyYXRpb24gZnJvbSBob3VycyBhbmQgbWludXRlcy5cbiAgICpcbiAgICogU3VwcG9ydGVkIGZvcm1hdHM6XG4gICAqICAgLSAyID0gMmggMDBtXG4gICAqICAgLSAyOjMwID0gMmggMzBtXG4gICAqICAgLSA6NSA9IDBoIDVtXG4gICAqICAgLSA6MzAgPSAwaCAzMG1cbiAgICogICAtIDIuNTAgPSAyaCAzMG1cbiAgICogICAtIC41ID0gMGggMzBtXG4gICAqXG4gICAqIEBwYXJhbSB7c3RyaW5nfSBoaG1tXG4gICAqL1xuICBzZXRISE1NKGhobW06IHN0cmluZyk6IHZvaWQge1xuICAgIGxldCBwYXJ0czogc3RyaW5nW10gPSBbXVxuICAgIGxldCBwYXR0ZXJuOiBSZWdFeHBcbiAgICBsZXQgaGg6IG51bWJlciB8IG51bGxcbiAgICBsZXQgbW06IG51bWJlciB8IG51bGxcbiAgICBjb25zdCBlcnJvciA9IGBJbnZhbGlkIGhoOm1tIGZvcm1hdDogJHtoaG1tfWBcblxuICAgIC8vIFBhcnNlIGhoIG9ubHkuIEV4OiAyID0gMmggMDBtLlxuICAgIHBhdHRlcm4gPSAvXihcXGR7MCwyfSkkL1xuICAgIGlmIChoaG1tLm1hdGNoKHBhdHRlcm4pKSB7XG4gICAgICBjb25zdCBtYXRjaGVzID0gaGhtbS5tYXRjaChwYXR0ZXJuKSBhcyBSZWdFeHBNYXRjaEFycmF5XG4gICAgICBoaCA9IHBhcnNlSW50KG1hdGNoZXMucG9wKCkgYXMgc3RyaW5nKVxuICAgICAgdGhpcy5zZWNvbmRzID0gaGggKiA2MCAqIDYwXG4gICAgICByZXR1cm5cbiAgICB9XG5cbiAgICAvLyBQYXJzZSBoaDptbSBkdXJhdGlvbi4gRXg6IDI6MzAgPSAyaCAzMG0uXG4gICAgcGF0dGVybiA9IC9eKFxcZHswLDJ9KTooXFxkezAsMn0pJC87XG4gICAgaWYgKGhobW0ubWF0Y2gocGF0dGVybikpIHtcbiAgICAgIGNvbnN0IG1hdGNoZXMgPSBoaG1tLm1hdGNoKHBhdHRlcm4pIGFzIFJlZ0V4cE1hdGNoQXJyYXlcbiAgICAgIHBhcnRzID0gbWF0Y2hlcy5zbGljZSgtMilcbiAgICAgIG1tID0gcGFyc2VJbnQocGFydHMucG9wKCkgfHwgJzAnKVxuICAgICAgaGggPSBwYXJzZUludChwYXJ0cy5wb3AoKSB8fCAnMCcpXG5cbiAgICAgIGlmIChtbSA+IDU5KSB0aHJvdyBuZXcgRXJyb3IoZXJyb3IpXG5cbiAgICAgIHRoaXMuc2Vjb25kcyA9IGhoICogNjAgKiA2MCArIG1tICogNjBcbiAgICAgIHJldHVyblxuICAgIH1cblxuICAgIC8vIFBhcnNlIGhoLm1tIGFzIGRlY2ltYWwuIEV4OiAyLjUgPSAyaCAzMG0uXG4gICAgcGF0dGVybiA9IC9eKFxcZHswLDJ9KVxcLihcXGR7MSwyfSkkL1xuICAgIGlmIChoaG1tLm1hdGNoKHBhdHRlcm4pKSB7XG4gICAgICBjb25zdCBtYXRjaGVzID0gaGhtbS5tYXRjaChwYXR0ZXJuKSBhcyBSZWdFeHBNYXRjaEFycmF5XG4gICAgICBwYXJ0cyA9IG1hdGNoZXMuc2xpY2UoLTIpXG4gICAgICBoaCA9IHBhcnNlSW50KHBhcnRzWzBdIHx8ICcwJylcbiAgICAgIGhoID0gTWF0aC5yb3VuZChoaClcbiAgICAgIG1tID0gcGFyc2VJbnQocGFydHNbMV0gfHwgJzAnKVxuICAgICAgbW0gPSAoNjAgKiBtbSkgLyBNYXRoLnBvdygxMCwgcGFydHNbMV0ubGVuZ3RoKVxuXG4gICAgICB0aGlzLnNlY29uZHMgPSBoaCAqIDYwICogNjAgKyBtbSAqIDYwXG4gICAgICByZXR1cm5cbiAgICB9XG5cbiAgICB0aHJvdyBuZXcgRXJyb3IoZXJyb3IpXG4gIH1cblxuICAvKipcbiAgICogR2V0cyB0aGUgZHVyYXRpb24gYXMgaG91cnMgYW5kIG1pbnV0ZXMuXG4gICAqXG4gICAqIEByZXR1cm4gc3RyaW5nXG4gICAqICAgVGltZSBpbiBoaDptbSBmb3JtYXQuXG4gICAqL1xuICBhc0hITU0oKTogc3RyaW5nIHtcbiAgICBjb25zdCBoaDogc3RyaW5nID0gdGhpcy5ob3Vycy50b1N0cmluZygpLnBhZFN0YXJ0KDIsICcwJylcbiAgICBjb25zdCBtbTogc3RyaW5nID0gKHRoaXMubWludXRlcyAlIDYwKS50b1N0cmluZygpLnBhZFN0YXJ0KDIsICcwJylcblxuICAgIHJldHVybiBgJHtoaH06JHttbX1gXG4gIH1cblxuICAvKipcbiAgICogR2V0cyB0aGUgZHVyYXRpb24gYXMgaG91cnMgaW4gZGVjaW1hbHMuXG4gICAqXG4gICAqIEByZXR1cm4gc3RyaW5nXG4gICAqICAgVGltZSBpbiBob3VycyAoZGVjaW1hbCkuIEV4OiAxLjUgZm9yIDEgaHIgMzAgbWluLlxuICAgKi9cbiAgYXNEZWNpbWFsKCk6IHN0cmluZyB7XG4gICAgLy8gT25seSBjb25zaWRlciBmdWxsIG1pbnV0ZXMuXG4gICAgY29uc3QgaG91cnM6IG51bWJlciA9IHRoaXMubWludXRlcyAvIDYwXG4gICAgLy8gQ29udmVydCB0byBob3Vycy4gRXg6IDBoIDI1bSBiZWNvbWVzIDAuNDE2LlxuICAgIGNvbnN0IG91dHB1dDogc3RyaW5nID0gaG91cnMudG9GaXhlZCgzKVxuICAgIC8vIFNpbmNlIHRvRml4ZWQgcm91bmRzIG9mZiB0aGUgbGFzdCBkaWdpdCwgd2UgaWdub3JlIGl0LlxuICAgIHJldHVybiBvdXRwdXQuc3Vic3RyKDAsIG91dHB1dC5sZW5ndGggLSAxKTtcbiAgfVxuXG4gIGFkZChvdGhlcjogRHVyYXRpb24pOiB2b2lkIHtcbiAgICB0aGlzLnNlY29uZHMgPSB0aGlzLnNlY29uZHMgKyBvdGhlci5zZWNvbmRzXG4gIH1cblxuICBzdWIob3RoZXI6IER1cmF0aW9uKTogdm9pZCB7XG4gICAgLy8gRHVyYXRpb24gY2Fubm90IGJlIG5lZ2F0aXZlLlxuICAgIHRoaXMuc2Vjb25kcyA9IE1hdGgubWF4KHRoaXMuc2Vjb25kcyAtIG90aGVyLnNlY29uZHMsIDApXG4gIH1cblxuICAvKipcbiAgICogUm91bmRzIHRvIHRoZSBuZWFyZXN0IG1pbnV0ZXMuXG4gICAqXG4gICAqIEBwYXJhbSB7Kn0gbWludXRlc1xuICAgKiAgIE51bWJlciBvZiBtaW51dGVzIHRvIHJvdW5kIHRvLiBFeDogNSwgMTAgb3IgMTUuXG4gICAqIEBwYXJhbSB7RHVyYXRpb25Sb3VuZGluZ01ldGhvZH0gbWV0aG9kXG4gICAqICAgUm91bmRpbmcgbG9naWMuXG4gICAqL1xuICByb3VuZFRvKG1pbnV0ZXM6IG51bWJlciwgbWV0aG9kOiBEdXJhdGlvblJvdW5kaW5nTWV0aG9kKTogdm9pZCB7XG4gICAgaWYgKDAgPT09IG1pbnV0ZXMpIHJldHVyblxuICAgIGNvbnN0IHNlY29uZHM6IG51bWJlciA9IG1pbnV0ZXMgKiA2MDtcblxuICAgIC8vIERvIG5vdGhpbmcgaWYgbm8gY29ycmVjdGlvbiAvIHJvdW5kaW5nIGlzIHJlcXVpcmVkLlxuICAgIGNvbnN0IGNvcnJlY3Rpb246IG51bWJlciA9IHRoaXMuc2Vjb25kcyAlIHNlY29uZHM7XG4gICAgaWYgKGNvcnJlY3Rpb24gPT09IDApIHJldHVyblxuXG4gICAgLy8gUm91bmQgYWNjb3JkaW5nIHRvIHJvdW5kaW5nIG1ldGhvZC5cbiAgICBzd2l0Y2ggKG1ldGhvZCkge1xuICAgICAgY2FzZSBEdXJhdGlvblJvdW5kaW5nTWV0aG9kLlJlZ3VsYXI6XG4gICAgICAgIGlmIChjb3JyZWN0aW9uID49IHNlY29uZHMgLyAyKSB7XG4gICAgICAgICAgdGhpcy5yb3VuZFRvKG1pbnV0ZXMsIER1cmF0aW9uUm91bmRpbmdNZXRob2QuVXApO1xuICAgICAgICB9XG4gICAgICAgIGVsc2Uge1xuICAgICAgICAgIHRoaXMucm91bmRUbyhtaW51dGVzLCBEdXJhdGlvblJvdW5kaW5nTWV0aG9kLkRvd24pO1xuICAgICAgICB9XG4gICAgICAgIGJyZWFrO1xuXG4gICAgICBjYXNlIER1cmF0aW9uUm91bmRpbmdNZXRob2QuVXA6XG4gICAgICAgIHRoaXMuYWRkKG5ldyBEdXJhdGlvbihzZWNvbmRzIC0gY29ycmVjdGlvbikpO1xuICAgICAgICBicmVhaztcblxuICAgICAgY2FzZSBEdXJhdGlvblJvdW5kaW5nTWV0aG9kLkRvd246XG4gICAgICAgIHRoaXMuc3ViKG5ldyBEdXJhdGlvbihjb3JyZWN0aW9uKSk7XG4gICAgICAgIGJyZWFrO1xuXG4gICAgICBkZWZhdWx0OlxuICAgICAgICB0aHJvdyBuZXcgRXJyb3IoJ0ludmFsaWQgcm91bmRpbmcgbWV0aG9kLicpXG4gICAgfVxuICB9XG59XG4iLCAiZW51bSBUeXBlIHtcbiAgTm90aWNlID0gJ25vdGljZScsXG4gIEVycm9yID0gJ2Vycm9yJyxcbiAgV2FybmluZyA9ICd3YXJuaW5nJ1xufVxuXG4vKipcbiAqIERpc3BsYXlzIGEgcmFpbHMtc3R5bGUgZmxhc2ggbWVzc2FnZS5cbiAqL1xuZnVuY3Rpb24gbWVzc2FnZSh0ZXh0OiBzdHJpbmcsIHR5cGU6IFR5cGUgPSBUeXBlLk5vdGljZSk6IHZvaWQge1xuICBjb25zdCBodG1sID0gdGV4dC50cmltKClcblxuICAvLyBTZXZlcmFsIHJlcXVlc3RzIGNhbiBmYWlsIGZvciB0aGUgc2FtZSByZWFzb24sIGUuZy4gd2hlbiBpbXBvcnRpbmcgbWFueVxuICAvLyBlbnRyaWVzOyBzaG93IGVhY2ggbWVzc2FnZSBvbmx5IG9uY2UuXG4gIGNvbnN0IG5vcm1hbGl6ZWQgPSAkKCc8ZGl2IC8+JykuaHRtbChodG1sKS5odG1sKClcbiAgY29uc3QgaXNTaG93biA9ICQoYCNjb250ZW50ID4gLmZsYXNoLnQyci4ke3R5cGV9YClcbiAgICAudG9BcnJheSgpXG4gICAgLnNvbWUoKGVsKSA9PiBlbC5pbm5lckhUTUwgPT09IG5vcm1hbGl6ZWQpXG4gIGlmIChpc1Nob3duKSByZXR1cm5cblxuICAkKCcjY29udGVudCcpLnByZXBlbmQoYDxkaXYgY2xhc3M9XCJmbGFzaCB0MnIgJHt0eXBlfVwiPiR7aHRtbH08L2Rpdj5gKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGVycm9yKHRleHQ6IHN0cmluZyk6IHZvaWQge1xuICBtZXNzYWdlKHRleHQsIFR5cGUuRXJyb3IpXG59XG5cbmV4cG9ydCBmdW5jdGlvbiB3YXJuaW5nKHRleHQ6IHN0cmluZyk6IHZvaWQge1xuICBtZXNzYWdlKHRleHQsIFR5cGUuV2FybmluZylcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIG5vdGljZSh0ZXh0OiBzdHJpbmcpOiB2b2lkIHtcbiAgbWVzc2FnZSh0ZXh0LCBUeXBlLk5vdGljZSlcbn1cblxuLyoqXG4gKiBDbGVhcnMgYWxsIGZsYXNoIG1lc3NhZ2VzLlxuICovXG5leHBvcnQgZnVuY3Rpb24gY2xlYXIoKTogdm9pZCB7XG4gICQoJy50MnIuZmxhc2gnKS5yZW1vdmUoKTtcbn1cbiIsICJpbXBvcnQgKiBhcyBkYXRldGltZSBmcm9tIFwiLi9kYXRldGltZS5qc1wiXG5cbi8qKlxuICogUmVwbGFjZXMgY2VydGFpbiBjaGFyYWN0ZXJzIHdpdGggSFRNTCBlbnRpdGllcy5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGh0bWxFbnRpdHlFbmNvZGUoc3RyOiBzdHJpbmcpOiBzdHJpbmcge1xuICByZXR1cm4gJCgnPGRpdiAvPicpXG4gICAgLnRleHQoc3RyKVxuICAgIC50ZXh0KClcbiAgICAucmVwbGFjZSgvXCIvZywgJyZxdW90OycpXG4gICAgLnJlcGxhY2UoLycvZywgJyZhcG9zOycpXG4gICAgLnJlcGxhY2UoLzwvZywgJyZsdDsnKVxuICAgIC5yZXBsYWNlKC8+L2csICcmZ3Q7Jyk7XG59XG5cbi8qKlxuICogR2V0cyBkYXRlIGZyb20gd2luZG93LmxvY2F0aW9uLmhhc2guXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBnZXREYXRlRnJvbUxvY2F0aW9uSGFzaCgpOiBzdHJpbmcgfCB1bmRlZmluZWQge1xuICBjb25zdCBtYXRjaGVzID0gd2luZG93LmxvY2F0aW9uLmhhc2gubWF0Y2goL14jPyhbXFxkXXs0fS1bXFxkXXsyfS1bXFxkXXsyfSkkLyk7XG4gIGlmICghbWF0Y2hlcykgcmV0dXJuXG5cbiAgY29uc3QgbWF0Y2g6IHN0cmluZyA9IG1hdGNoZXMucG9wKCkgYXMgc3RyaW5nXG4gIHRyeSB7XG4gICAgcmV0dXJuIGRhdGV0aW1lLkRhdGVUaW1lLmZyb21TdHJpbmcobWF0Y2gpLnRvSFRNTERhdGVTdHJpbmcoKVxuICB9IGNhdGNoKGUpIHtcbiAgICBjb25zb2xlLmRlYnVnKCdEYXRlIG5vdCBkZXRlY3RlZCBpbiBVUkwgZnJhZ21lbnQnKVxuICB9XG59XG5cbi8qKlxuICogRXZlbnQgQ2FsbGJhY2suXG4gKlxuICogQ2FsbGJhY2tzIGZvciBjdXN0b20gZXZlbnRzLlxuICovXG5leHBvcnQgaW50ZXJmYWNlIEV2ZW50TGlzdGVuZXIgeyAoKTogdm9pZCB9XG5cbi8qKlxuICogRXZlbnQgTWFuYWdlci5cbiAqXG4gKiBIYW5kbGVzIHJlZ2lzdHJ5IGFuZCBkaXNwYXRjaCBvZiBldmVudHMuXG4gKi9cbmV4cG9ydCBjbGFzcyBFdmVudE1hbmFnZXIge1xuICByZWFkb25seSBsaXN0ZW5lcnM6IHsgW2luZGV4OiBzdHJpbmddOiBFdmVudExpc3RlbmVyW10gfVxuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIHRoaXMubGlzdGVuZXJzID0ge31cbiAgfVxuXG4gIHB1YmxpYyBvbihldmVudE5hbWU6IHN0cmluZywgY2FsbGJhY2s6IEV2ZW50TGlzdGVuZXIpOiB2b2lkIHtcbiAgICBpZiAodHlwZW9mIHRoaXMubGlzdGVuZXJzW2V2ZW50TmFtZV0gPT09ICd1bmRlZmluZWQnKSB7XG4gICAgICB0aGlzLmxpc3RlbmVyc1tldmVudE5hbWVdID0gW11cbiAgICB9XG5cbiAgICB0aGlzLmxpc3RlbmVyc1tldmVudE5hbWVdLnB1c2goY2FsbGJhY2spXG4gIH1cblxuICBwdWJsaWMgdHJpZ2dlcihldmVudE5hbWU6IHN0cmluZyk6IHZvaWQge1xuICAgIGlmICh0eXBlb2YgdGhpcy5saXN0ZW5lcnNbZXZlbnROYW1lXSA9PT0gJ3VuZGVmaW5lZCcpIHJldHVyblxuXG4gICAgZm9yIChjb25zdCBsaXN0ZW5lciBvZiB0aGlzLmxpc3RlbmVyc1tldmVudE5hbWVdKSB7XG4gICAgICBsaXN0ZW5lcigpXG4gICAgfVxuICB9XG59XG4iLCAiLyoqXG4gKiBFeHRyYWN0cyBhIGRpc3BsYXlhYmxlIGVycm9yIG1lc3NhZ2UgZnJvbSBhIGZhaWxlZCByZXF1ZXN0LlxuICpcbiAqIFBsdWdpbiBlbmRwb2ludHMgcmVzcG9uZCB3aXRoIHtcImVycm9yc1wiOiAuLi59LCB3aGVyZSBlcnJvcnMgaXMgYSBzdHJpbmcgb3JcbiAqIGFuIGFycmF5IG9mIHN0cmluZ3MuIFJldHVybnMgbnVsbCBpZiBubyBzaG9ydCwgbm9uLWVtcHR5IG1lc3NhZ2UgaXMgZm91bmQsXG4gKiBlLmcuIHdoZW4gdGhlIHJlc3BvbnNlIGlzIGFuIEhUTUwgZXJyb3IgcGFnZS5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGdldFJlcXVlc3RFcnJvck1lc3NhZ2UoeGhyPzogeyByZXNwb25zZUpTT04/OiB7IGVycm9ycz86IHVua25vd24gfSB9KTogc3RyaW5nIHwgbnVsbCB7XG4gIGNvbnN0IGVycm9ycyA9IHhociAmJiB4aHIucmVzcG9uc2VKU09OID8geGhyLnJlc3BvbnNlSlNPTi5lcnJvcnMgOiB1bmRlZmluZWRcbiAgY29uc3QgbWVzc2FnZXMgPSAoQXJyYXkuaXNBcnJheShlcnJvcnMpID8gZXJyb3JzIDogW2Vycm9yc10pXG4gICAgLmZpbHRlcigoZSk6IGUgaXMgc3RyaW5nID0+IHR5cGVvZiBlID09PSAnc3RyaW5nJylcbiAgICAubWFwKChlKSA9PiBlLnRyaW0oKSlcbiAgICAuZmlsdGVyKChlKSA9PiBlLmxlbmd0aCA+IDAgJiYgZS5sZW5ndGggPD0gMjAwKVxuXG4gIHJldHVybiBtZXNzYWdlcy5sZW5ndGggPiAwID8gbWVzc2FnZXMuam9pbignICcpIDogbnVsbFxufVxuXG4vKipcbiAqIFJlcXVlc3QgUXVldWUuXG4gKlxuICogU2VxdWVudGlhbGx5IGV4ZWN1dGVzIEFKQVggcmVxdWVzdHMuXG4gKi9cbmV4cG9ydCBjbGFzcyBSZXF1ZXN0UXVldWUge1xuXG4gIC8qKlxuICAgKiBSZXF1ZXN0cyB0byBiZSBwcm9jZXNzZWQuXG4gICAqIEBwcml2YXRlXG4gICAqL1xuICBwcml2YXRlIF9pdGVtczogSlF1ZXJ5LkFqYXhTZXR0aW5nc1tdXG5cbiAgLyoqXG4gICAqIFdoZXRoZXIgYSByZXF1ZXN0IGlzIGluIHByb2dyZXNzLlxuICAgKiBAcHJpdmF0ZVxuICAgKi9cbiAgcHJpdmF0ZSBfcmVxdWVzdEluUHJvZ3Jlc3M6IGJvb2xlYW5cblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICB0aGlzLl9pdGVtcyA9IFtdXG4gICAgdGhpcy5fcmVxdWVzdEluUHJvZ3Jlc3MgPSBmYWxzZVxuICB9XG5cbiAgLyoqXG4gICAqIE51bWJlciBvZiByZXF1ZXN0cyBjdXJyZW50bHkgaW4gdGhlIHF1ZXVlLlxuICAgKi9cbiAgZ2V0IGxlbmd0aCgpOiBudW1iZXIge1xuICAgIHJldHVybiB0aGlzLl9pdGVtcy5sZW5ndGhcbiAgfVxuXG4gIC8qKlxuICAgKiBBZGRzIGFuIEFKQVggcmVxdWVzdCB0byB0aGUgZXhlY3V0aW9uIHF1ZXVlLlxuICAgKlxuICAgKiBSZXF1ZXN0cyBiZSBleGVjdXRlZCBvbmUgYWZ0ZXIgdGhlIG90aGVyIHVudGlsIGFsbCBpdGVtcyBpbiB0aGUgcXVldWUgaGF2ZVxuICAgKiBiZWVuIHByb2Nlc3NlZC5cbiAgICovXG4gIGFkZEl0ZW0ob3B0czogSlF1ZXJ5LkFqYXhTZXR0aW5ncyk6IHZvaWQge1xuICAgIHRoaXMuX2l0ZW1zLnB1c2gob3B0cylcbiAgICB0aGlzLnByb2Nlc3NJdGVtKClcbiAgfVxuXG4gIC8qKlxuICAgKiBQcm9jZXNzZXMgdGhlIG5leHQgcmVxdWVzdC5cbiAgICovXG4gIHByb2Nlc3NJdGVtKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLmxlbmd0aCA9PT0gMCB8fCB0aGlzLl9yZXF1ZXN0SW5Qcm9ncmVzcykgcmV0dXJuXG4gICAgdGhpcy5fcmVxdWVzdEluUHJvZ3Jlc3MgPSB0cnVlO1xuXG4gICAgY29uc3QgdGhhdCA9IHRoaXNcbiAgICBjb25zdCBvcHRzID0gdGhpcy5faXRlbXMuc2hpZnQoKVxuICAgIGlmIChvcHRzID09PSB1bmRlZmluZWQpIHtcbiAgICAgIHJldHVyblxuICAgIH1cblxuICAgIGNvbnNvbGUuZGVidWcoJ1Byb2Nlc3NpbmcgQUpBWCBxdWV1ZSAoJyArIHRoaXMubGVuZ3RoICsgJyByZW1haW5pbmcpLicsIG9wdHMpXG5cbiAgICBjb25zdCBvcmlnaW5hbENhbGxiYWNrID0gb3B0cy5jb21wbGV0ZSBhcyBKUXVlcnkuQWpheC5Db21wbGV0ZUNhbGxiYWNrPEVsZW1lbnQ+XG4gICAgb3B0cy5jb21wbGV0ZSA9IGZ1bmN0aW9uICh4aHI6IEpRdWVyeS5qcVhIUiwgc3RhdHVzOiBKUXVlcnkuQWpheC5UZXh0U3RhdHVzKSB7XG4gICAgICBpZiAodHlwZW9mIG9yaWdpbmFsQ2FsbGJhY2sgIT09ICd1bmRlZmluZWQnKSB7XG4gICAgICAgIChvcmlnaW5hbENhbGxiYWNrKS5jYWxsKHRoaXMsIHhociwgc3RhdHVzKVxuICAgICAgfVxuXG4gICAgICAvLyBQcm9jZXNzIHRoZSBuZXh0IGl0ZW0gaW4gdGhlIHF1ZXVlLCBpZiBhbnkuXG4gICAgICB0aGF0Ll9yZXF1ZXN0SW5Qcm9ncmVzcyA9IGZhbHNlXG4gICAgICB0aGF0LnByb2Nlc3NJdGVtKClcbiAgICB9O1xuXG4gICAgLy8gUHJvY2VzcyBjdXJyZW50IGl0ZW0uXG4gICAgJC5hamF4KG9wdHMpO1xuICB9XG5cbn1cbiIsICJpbXBvcnQgKiBhcyBkYXRldGltZSBmcm9tIFwiLi9kYXRldGltZS5qc1wiXG5pbXBvcnQgKiBhcyBtb2RlbHMgZnJvbSBcIi4vbW9kZWxzLmpzXCJcbmltcG9ydCAqIGFzIGZsYXNoIGZyb20gXCIuL2ZsYXNoLmpzXCJcbmltcG9ydCAqIGFzIHV0aWxzIGZyb20gXCIuL3V0aWxzLmpzXCJcbmltcG9ydCB7dHJhbnNsYXRlIGFzIHR9IGZyb20gXCIuL2kxOG4uanNcIlxuaW1wb3J0IHtSZXF1ZXN0UXVldWUsIGdldFJlcXVlc3RFcnJvck1lc3NhZ2V9IGZyb20gXCIuL3JlcXVlc3QuanNcIlxuaW1wb3J0IHtUZW1wb3JhcnlTdG9yYWdlfSBmcm9tIFwiLi9zdG9yYWdlLmpzXCJcbmltcG9ydCB7VGltZUVudHJ5QWN0aXZpdHl9IGZyb20gXCIuL21vZGVscy5qc1wiXG5cbmludGVyZmFjZSBHZXRMYXN0RXhwb3J0RGF0ZUNhbGxiYWNrIHtcbiAgKGRhdGU6IGRhdGV0aW1lLkRhdGVUaW1lIHwgbnVsbCk6IHZvaWRcbn1cblxuaW50ZXJmYWNlIEdldFRpbWVFbnRyaWVzUGFyYW1zIHtcbiAgZnJvbTogZGF0ZXRpbWUuRGF0ZVRpbWVcbiAgdGlsbDogZGF0ZXRpbWUuRGF0ZVRpbWVcbn1cblxuaW50ZXJmYWNlIEdldFRpbWVFbnRyaWVzUmVzcG9uc2Uge1xuICB0aW1lX2VudHJpZXM6IG1vZGVscy5UaW1lRW50cnlbXVxufVxuXG5pbnRlcmZhY2UgR2V0VGltZUVudHJpZXNDYWxsYmFjayB7XG4gIChlbnRyaWVzOiBtb2RlbHMuVGltZUVudHJ5W10gfCBudWxsKTogdm9pZFxufVxuXG5pbnRlcmZhY2UgR2V0VGltZUVudHJ5QWN0aXZpdGllc1Jlc3BvbnNlIHtcbiAgdGltZV9lbnRyeV9hY3Rpdml0aWVzOiBtb2RlbHMuVGltZUVudHJ5QWN0aXZpdHlbXVxufVxuXG5pbnRlcmZhY2UgR2V0VGltZUVudHJ5QWN0aXZpdGllc0NhbGxiYWNrIHtcbiAgKGFjdGl2aXRpZXM6IFRpbWVFbnRyeUFjdGl2aXR5W10gfCBudWxsKTogdm9pZFxufVxuXG5pbnRlcmZhY2UgR2V0VG9nZ2xUaW1lRW50cmllc1BhcmFtcyB7XG4gIGZyb206IGRhdGV0aW1lLkRhdGVUaW1lXG4gIHRpbGw6IGRhdGV0aW1lLkRhdGVUaW1lXG4gIHdvcmtzcGFjZUlkOiBudW1iZXIgfCBudWxsXG59XG5cbmludGVyZmFjZSBHZXRUb2dnbFRpbWVFbnRyaWVzQ2FsbGJhY2sge1xuICAoZW50cmllczogbW9kZWxzLktleWVkVG9nZ2xUaW1lRW50cnlDb2xsZWN0aW9uKTogdm9pZFxufVxuXG5pbnRlcmZhY2UgR2V0VG9nZ2xXb3Jrc3BhY2VzQ2FsbGJhY2sge1xuICAod29ya3NwYWNlczogbW9kZWxzLlRvZ2dsV29ya3NwYWNlW10gfCBudWxsKTogdm9pZFxufVxuXG5pbnRlcmZhY2UgUG9zdFRpbWVFbnRyeVBhcmFtcyB7XG4gIHRpbWVfZW50cnk6IHtcbiAgICBzcGVudF9vbjogc3RyaW5nXG4gICAgaXNzdWVfaWQ6IG51bWJlclxuICAgIGNvbW1lbnRzOiBzdHJpbmdcbiAgICBhY3Rpdml0eV9pZDogbnVtYmVyIHwgbnVsbFxuICAgIGhvdXJzOiBzdHJpbmdcbiAgfSxcbiAgdG9nZ2xfaWRzOiBudW1iZXJbXVxufVxuXG5pbnRlcmZhY2UgUG9zdFRpbWVFbnRyeUNhbGxiYWNrIHtcbiAgKGVycm9yczogc3RyaW5nW10pOiB2b2lkXG59XG5cbi8qKlxuICogU2VuZHMgcmVxdWVzdHMgdG8gUmVkbWluZSBBUEkgZW5kcG9pbnRzLlxuICovXG5leHBvcnQgY2xhc3MgUmVkbWluZUFQSVNlcnZpY2Uge1xuICByZWFkb25seSBfYXBpS2V5OiBzdHJpbmdcbiAgcmVhZG9ubHkgX2Jhc2VVcmw6IHN0cmluZ1xuICByZWFkb25seSBfY2FjaGU6IFRlbXBvcmFyeVN0b3JhZ2VcbiAgcHVibGljIHJlcXVlc3RRdWV1ZTogUmVxdWVzdFF1ZXVlXG5cbiAgY29uc3RydWN0b3IoYXBpS2V5OiBzdHJpbmcpIHtcbiAgICB0aGlzLl9iYXNlVXJsID0gd2luZG93LmxvY2F0aW9uLm9yaWdpblxuICAgIHRoaXMuX2FwaUtleSA9IGFwaUtleVxuICAgIHRoaXMuX2NhY2hlID0gbmV3IFRlbXBvcmFyeVN0b3JhZ2UoKVxuICAgIHRoaXMucmVxdWVzdFF1ZXVlID0gbmV3IFJlcXVlc3RRdWV1ZSgpXG4gIH1cblxuICAvKipcbiAgICogU2VuZHMgYW4gQUpBWCByZXF1ZXN0IHRvIFJlZG1pbmUgd2l0aCB0aGUgZ2l2ZW4gb3B0aW9ucy5cbiAgICpcbiAgICogQXV0b21hdGljYWxseSBpbmplY3RzIGF1dGggaGVhZGVycy5cbiAgICpcbiAgICogQHBhcmFtIG9wdHNcbiAgICogICBSZXF1ZXN0IG9wdGlvbnMuXG4gICAqL1xuICByZXF1ZXN0KG9wdHM6IEpRdWVyeS5BamF4U2V0dGluZ3MpOiB2b2lkIHtcbiAgICBpZiAoIW9wdHMudXJsKSB0aHJvdyBuZXcgRXJyb3IoJ01pc3NpbmcgcmVxdWlyZWQgcGFyYW1ldGVyOiB1cmwnKVxuXG4gICAgaWYgKG9wdHMudXJsLm1hdGNoKC9eXFwvLykpIHtcbiAgICAgIG9wdHMudXJsID0gdGhpcy5fYmFzZVVybCArIG9wdHMudXJsXG4gICAgfVxuXG4gICAgb3B0cy5oZWFkZXJzID0gb3B0cy5oZWFkZXJzIHx8IHt9XG4gICAgb3B0cy5oZWFkZXJzWydYLVJlZG1pbmUtQVBJLUtleSddID0gdGhpcy5fYXBpS2V5XG4gICAgb3B0cy50aW1lb3V0ID0gb3B0cy50aW1lb3V0IHx8IDMwMDBcblxuICAgIHRoaXMucmVxdWVzdFF1ZXVlLmFkZEl0ZW0ob3B0cylcbiAgfVxuXG4gIGhhbmRsZVJlcXVlc3RTdWNjZXNzPFR5cGU+KHR5cGU6IHN0cmluZywgZGF0YTogVHlwZSk6IHZvaWQge1xuICAgIGNvbnNvbGUuZGVidWcoYFJlcXVlc3Qgc3VjY2VlZGVkOiAke3R5cGV9YCwgZGF0YSlcbiAgfVxuXG4gIGhhbmRsZVJlcXVlc3RFcnJvcih0eXBlOiBzdHJpbmcsIHhocj86IEpRdWVyeS5qcVhIUik6IHZvaWQge1xuICAgIGNvbnN0IG1lc3NhZ2UgPSBnZXRSZXF1ZXN0RXJyb3JNZXNzYWdlKHhocilcbiAgICBmbGFzaC5lcnJvcihtZXNzYWdlID8gdXRpbHMuaHRtbEVudGl0eUVuY29kZShtZXNzYWdlKSA6IHQoJ3Qyci5lcnJvci5hamF4X2xvYWQnKSlcbiAgICBjb25zb2xlLmVycm9yKGBSZXF1ZXN0IGZhaWxlZDogJHt0eXBlfWAsIG1lc3NhZ2UpXG4gIH1cblxuICAvKipcbiAgICogRmV0Y2hlcyBSZWRtaW5lIHRpbWUgZW50cmllcy5cbiAgICpcbiAgICogQHBhcmFtIHtvYmplY3R9IHBhcmFtc1xuICAgKiAgIFF1ZXJ5IHBhcmFtZXRlcnMuXG4gICAqIEBwYXJhbSB7ZnVuY3Rpb259IGNhbGxiYWNrXG4gICAqICAgUmVjZWl2ZXMgdGltZSBlbnRyaWVzIG9yIG51bGwuXG4gICAqL1xuICBnZXRUaW1lRW50cmllcyhwYXJhbXM6IEdldFRpbWVFbnRyaWVzUGFyYW1zLCBjYWxsYmFjazogR2V0VGltZUVudHJpZXNDYWxsYmFjayk6IHZvaWQge1xuICAgIGNvbnN0IHRoYXQgPSB0aGlzXG4gICAgdGhpcy5yZXF1ZXN0KHtcbiAgICAgIGFzeW5jOiB0cnVlLFxuICAgICAgbWV0aG9kOiAnZ2V0JyxcbiAgICAgIHVybDogJy90b2dnbDJyZWRtaW5lL3JlZG1pbmUvdGltZV9lbnRyaWVzJyxcbiAgICAgIGRhdGE6IHtcbiAgICAgICAgZnJvbTogcGFyYW1zLmZyb20udG9JU09TdHJpbmcodHJ1ZSksXG4gICAgICAgIHRpbGw6IHBhcmFtcy50aWxsLnRvSVNPU3RyaW5nKHRydWUpXG4gICAgICB9LFxuICAgICAgc3VjY2VzczogZnVuY3Rpb24gKGRhdGE6IEdldFRpbWVFbnRyaWVzUmVzcG9uc2UpIHtcbiAgICAgICAgaWYgKHR5cGVvZiBkYXRhLnRpbWVfZW50cmllcyA9PT0gJ3VuZGVmaW5lZCcpIHtcbiAgICAgICAgICB0aGF0LmhhbmRsZVJlcXVlc3RFcnJvcignUmVkbWluZSB0aW1lIGVudHJpZXMnKVxuICAgICAgICAgIGNhbGxiYWNrKG51bGwpXG4gICAgICAgICAgcmV0dXJuXG4gICAgICAgIH1cblxuICAgICAgICB0aGF0LmhhbmRsZVJlcXVlc3RTdWNjZXNzKCdSZWRtaW5lIHRpbWUgZW50cmllcycsIGRhdGEpXG5cbiAgICAgICAgY29uc3QgdGltZV9lbnRyaWVzOiBtb2RlbHMuVGltZUVudHJ5W10gPSBkYXRhLnRpbWVfZW50cmllcy5tYXAoKGVudHJ5OiBtb2RlbHMuVGltZUVudHJ5KSA9PiB7XG4gICAgICAgICAgZW50cnkuZHVyYXRpb24gPSBuZXcgZGF0ZXRpbWUuRHVyYXRpb24oXG4gICAgICAgICAgICBNYXRoLmZsb29yKHBhcnNlRmxvYXQoZW50cnkuaG91cnMpICogMzYwMClcbiAgICAgICAgICApXG4gICAgICAgICAgcmV0dXJuIGVudHJ5XG4gICAgICAgIH0pXG5cbiAgICAgICAgY2FsbGJhY2sodGltZV9lbnRyaWVzKTtcbiAgICAgIH0sXG4gICAgICBlcnJvcjogKHhocjogSlF1ZXJ5LmpxWEhSKSA9PiB7XG4gICAgICAgIHRoYXQuaGFuZGxlUmVxdWVzdEVycm9yKCdSZWRtaW5lIHRpbWUgZW50cmllcycsIHhocilcbiAgICAgICAgY2FsbGJhY2sobnVsbClcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIC8qKlxuICAgKiBGZXRjaGVzIGFuZCBjYWNoZXMgdGltZSBlbnRyeSBhY3Rpdml0aWVzLlxuICAgKlxuICAgKiBAcGFyYW0gY2FsbGJhY2tcbiAgICogICBmdW5jdGlvbiAoYWN0aXZpdGllcywgbnVsbCkge31cbiAgICovXG4gIGdldFRpbWVFbnRyeUFjdGl2aXRpZXMoY2FsbGJhY2s6IEdldFRpbWVFbnRyeUFjdGl2aXRpZXNDYWxsYmFjayk6IHZvaWQge1xuICAgIGNvbnN0IGFjdGl2aXRpZXM6IFRpbWVFbnRyeUFjdGl2aXR5W10gPSB0aGlzLl9jYWNoZS5nZXQoJ3JlZG1pbmUuYWN0aXZpdGllcycpXG4gICAgaWYgKGFjdGl2aXRpZXMpIHtcbiAgICAgIGNhbGxiYWNrKGFjdGl2aXRpZXMpXG4gICAgICByZXR1cm5cbiAgICB9XG5cbiAgICBjb25zdCB0aGF0ID0gdGhpc1xuICAgIHRoaXMucmVxdWVzdCh7XG4gICAgICB1cmw6ICcvZW51bWVyYXRpb25zL3RpbWVfZW50cnlfYWN0aXZpdGllcy5qc29uJyxcbiAgICAgIHN1Y2Nlc3M6IChkYXRhOiBHZXRUaW1lRW50cnlBY3Rpdml0aWVzUmVzcG9uc2UpID0+IHtcbiAgICAgICAgdGhhdC5oYW5kbGVSZXF1ZXN0U3VjY2VzcygnVGltZSBlbnRyeSBhY3Rpdml0aWVzJywgZGF0YSlcbiAgICAgICAgdGhhdC5fY2FjaGUuc2V0KCdyZWRtaW5lLmFjdGl2aXRpZXMnLCBkYXRhLnRpbWVfZW50cnlfYWN0aXZpdGllcylcbiAgICAgICAgY2FsbGJhY2soZGF0YS50aW1lX2VudHJ5X2FjdGl2aXRpZXMpXG4gICAgICB9LFxuICAgICAgZXJyb3I6ICh4aHI6IEpRdWVyeS5qcVhIUikgPT4ge1xuICAgICAgICB0aGF0LmhhbmRsZVJlcXVlc3RFcnJvcignVGltZSBlbnRyeSBhY3Rpdml0aWVzJywgeGhyKVxuICAgICAgICBjYWxsYmFjayhudWxsKVxuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgLyoqXG4gICAqIEZldGNoZXMgdGhlIGxhc3QgZGF0ZSBvbiB3aGljaCB0aW1lIGVudHJpZXMgd2VyZSBmb3VuZCBmb3IgdGhlIGN1cnJlbnQgdXNlci5cbiAgICpcbiAgICogVGltZSBlbnRyaWVzIGZvciBmdXR1cmUgZGF0ZXMgYXJlIGlnbm9yZWQuXG4gICAqXG4gICAqIEBwYXJhbSB7R2V0TGFzdEV4cG9ydERhdGVDYWxsYmFja30gY2FsbGJhY2tcbiAgICogICBSZWNlaXZlcyBhIERhdGUgb2JqZWN0IG9yIG51bGwuXG4gICAqL1xuICBnZXRMYXN0SW1wb3J0RGF0ZShjYWxsYmFjazogR2V0TGFzdEV4cG9ydERhdGVDYWxsYmFjayk6IHZvaWQge1xuICAgIGNvbnN0IG9wdHM6IEpRdWVyeS5BamF4U2V0dGluZ3MgPSB7fVxuICAgIG9wdHMudXJsID0gJy90aW1lX2VudHJpZXMuanNvbidcbiAgICBvcHRzLmRhdGEgPSB7XG4gICAgICB1c2VyX2lkOiAnbWUnLFxuICAgICAgbGltaXQ6IDEsXG4gICAgICAvLyBJZ25vcmUgZW50cmllcyBtYWRlIGluIHRoZSBmdXR1cmUuXG4gICAgICB0bzogKG5ldyBkYXRldGltZS5EYXRlVGltZSgpKS50b0hUTUxEYXRlU3RyaW5nKClcbiAgICB9XG5cbiAgICBjb25zdCB0aGF0ID0gdGhpc1xuICAgIG9wdHMuc3VjY2VzcyA9IChkYXRhOiBHZXRUaW1lRW50cmllc1Jlc3BvbnNlKSA9PiB7XG4gICAgICB0aGlzLmhhbmRsZVJlcXVlc3RTdWNjZXNzKCdMYXN0IGltcG9ydCBkYXRlJywgZGF0YSlcbiAgICAgIGlmIChkYXRhLnRpbWVfZW50cmllcy5sZW5ndGggPT09IDApIHtcbiAgICAgICAgY2FsbGJhY2sobnVsbClcbiAgICAgICAgcmV0dXJuXG4gICAgICB9XG5cbiAgICAgIGNvbnN0IGxhc3RUaW1lRW50cnkgPSBkYXRhLnRpbWVfZW50cmllcy5wb3AoKSBhcyBtb2RlbHMuVGltZUVudHJ5XG4gICAgICBjb25zdCBsYXN0SW1wb3J0RGF0ZSA9IGRhdGV0aW1lLkRhdGVUaW1lLmZyb21TdHJpbmcoYCR7bGFzdFRpbWVFbnRyeS5zcGVudF9vbn0gMDA6MDA6MDBgKVxuICAgICAgY2FsbGJhY2sobGFzdEltcG9ydERhdGUpXG4gICAgfVxuICAgIG9wdHMuZXJyb3IgPSAoeGhyOiBKUXVlcnkuanFYSFIpID0+IHtcbiAgICAgIHRoYXQuaGFuZGxlUmVxdWVzdEVycm9yKCdMYXN0IGltcG9ydCBkYXRlJywgeGhyKVxuICAgICAgY2FsbGJhY2sobnVsbClcbiAgICB9XG5cbiAgICB0aGlzLnJlcXVlc3Qob3B0cylcbiAgfVxuXG4gIC8qKlxuICAgKiBGZXRjaGVzIFRvZ2dsIHRpbWUgZW50cmllcy5cbiAgICpcbiAgICogQHBhcmFtIHtvYmplY3R9IHBhcmFtc1xuICAgKiAgIFF1ZXJ5IHBhcmFtZXRlcnMuXG4gICAqIEBwYXJhbSB7ZnVuY3Rpb259IGNhbGxiYWNrXG4gICAqICAgUmVjZWl2ZXMgVG9nZ2wgdGltZSBlbnRyeSBncm91cHMgb3IgbnVsbC5cbiAgICovXG4gIGdldFRvZ2dsVGltZUVudHJpZXMocGFyYW1zOiBHZXRUb2dnbFRpbWVFbnRyaWVzUGFyYW1zLCBjYWxsYmFjazogR2V0VG9nZ2xUaW1lRW50cmllc0NhbGxiYWNrKTogdm9pZCB7XG4gICAgY29uc3QgZGF0YSA9IHtcbiAgICAgIGZyb206IHBhcmFtcy5mcm9tLnRvSVNPU3RyaW5nKCksXG4gICAgICB0aWxsOiBwYXJhbXMudGlsbC50b0lTT1N0cmluZygpLFxuICAgICAgd29ya3NwYWNlX2lkOiBwYXJhbXMud29ya3NwYWNlSWQgfHwgbnVsbFxuICAgIH1cblxuICAgIHRoaXMucmVxdWVzdCh7XG4gICAgICB1cmw6ICcvdG9nZ2wycmVkbWluZS90b2dnbC90aW1lX2VudHJpZXMnLFxuICAgICAgZGF0YTogZGF0YSxcbiAgICAgIHN1Y2Nlc3M6ICh0aW1lX2VudHJpZXM6IG1vZGVscy5LZXllZFRvZ2dsVGltZUVudHJ5Q29sbGVjdGlvbikgPT4ge1xuICAgICAgICB0aGlzLmhhbmRsZVJlcXVlc3RTdWNjZXNzKCdUb2dnbCB0aW1lIGVudHJpZXMnLCB0aW1lX2VudHJpZXMpXG4gICAgICAgIGNhbGxiYWNrKHRpbWVfZW50cmllcylcbiAgICAgIH0sXG4gICAgICBlcnJvcjogKHhocjogSlF1ZXJ5LmpxWEhSKSA9PiB7XG4gICAgICAgIHRoaXMuaGFuZGxlUmVxdWVzdEVycm9yKCdUb2dnbCB0aW1lIGVudHJpZXMnLCB4aHIpXG4gICAgICAgIGNhbGxiYWNrKHt9KVxuICAgICAgfVxuICAgIH0pXG4gIH1cblxuICAvKipcbiAgICogRmV0Y2hlcyBhbmQgY2FjaGVzIFRvZ2dsIHdvcmtzcGFjZXMuXG4gICAqXG4gICAqIEBwYXJhbSB7ZnVuY3Rpb259IGNhbGxiYWNrXG4gICAqICAgUmVjZWl2ZXMgd29ya3NwYWNlcyBvciBudWxsLlxuICAgKi9cbiAgZ2V0VG9nZ2xXb3Jrc3BhY2VzKGNhbGxiYWNrOiBHZXRUb2dnbFdvcmtzcGFjZXNDYWxsYmFjayk6IHZvaWQge1xuICAgIGNvbnN0IHdvcmtzcGFjZXMgPSB0aGlzLl9jYWNoZS5nZXQoJ3RvZ2dsLndvcmtzcGFjZXMnKVxuICAgIGlmICh3b3Jrc3BhY2VzKSB7XG4gICAgICBjYWxsYmFjayh3b3Jrc3BhY2VzKVxuICAgICAgcmV0dXJuXG4gICAgfVxuXG4gICAgY29uc3QgdGhhdCA9IHRoaXNcbiAgICB0aGlzLnJlcXVlc3Qoe1xuICAgICAgdXJsOiAnL3RvZ2dsMnJlZG1pbmUvdG9nZ2wvd29ya3NwYWNlcycsXG4gICAgICBzdWNjZXNzOiAod29ya3NwYWNlczogbW9kZWxzLlRvZ2dsV29ya3NwYWNlW10pID0+IHtcbiAgICAgICAgdGhhdC5oYW5kbGVSZXF1ZXN0U3VjY2VzcygnVG9nZ2wgd29ya3NwYWNlcycsIHdvcmtzcGFjZXMpXG4gICAgICAgIHRoYXQuX2NhY2hlLnNldCgndG9nZ2wud29ya3NwYWNlcycsIHdvcmtzcGFjZXMpXG4gICAgICAgIGNhbGxiYWNrKHdvcmtzcGFjZXMpXG4gICAgICB9LFxuICAgICAgZXJyb3I6ICh4aHI6IEpRdWVyeS5qcVhIUikgPT4ge1xuICAgICAgICB0aGF0LmhhbmRsZVJlcXVlc3RFcnJvcignVG9nZ2wgd29ya3NwYWNlcycsIHhocilcbiAgICAgICAgY2FsbGJhY2sobnVsbClcbiAgICAgIH1cbiAgICB9KVxuICB9XG5cbiAgLyoqXG4gICAqIEF0dGVtcHRzIHRvIGNyZWF0ZSBhIFRpbWUgRW50cnkgb24gUmVkbWluZS5cbiAgICpcbiAgICogQHBhcmFtIHtQb3N0VGltZUVudHJ5UGFyYW1zfSBwYXJhbXNcbiAgICogICBUaW1lIGVudHJ5IGRhdGEuXG4gICAqIEBwYXJhbSB7UG9zdFRpbWVFbnRyeUNhbGxiYWNrfSBjYWxsYmFja1xuICAgKiAgIFJlY2VpdmVzIGFuIGFycmF5IG9mIGVycm9yIG1lc3NhZ2VzLCB3aGljaCBpcyBlbXB0eSBvbiBzdWNjZXNzLlxuICAgKi9cbiAgcG9zdFRpbWVFbnRyeShwYXJhbXM6IFBvc3RUaW1lRW50cnlQYXJhbXMsIGNhbGxiYWNrOiBQb3N0VGltZUVudHJ5Q2FsbGJhY2spOiB2b2lkIHtcbiAgICBjb25zdCB0aGF0ID0gdGhpc1xuICAgIHRoaXMucmVxdWVzdCh7XG4gICAgICBhc3luYzogdHJ1ZSxcbiAgICAgIHVybDogJy90b2dnbDJyZWRtaW5lL2ltcG9ydCcsXG4gICAgICBtZXRob2Q6ICdwb3N0JyxcbiAgICAgIGRhdGE6IEpTT04uc3RyaW5naWZ5KHBhcmFtcyksXG4gICAgICBjb250ZW50VHlwZTogJ2FwcGxpY2F0aW9uL2pzb24nLFxuICAgICAgc3VjY2VzczogKGRhdGE6IHN0cmluZ1tdKSA9PiB7XG4gICAgICAgIHRoYXQuaGFuZGxlUmVxdWVzdFN1Y2Nlc3MoJ1RpbWUgZW50cnkgaW1wb3J0JywgZGF0YSlcbiAgICAgICAgY2FsbGJhY2soW10pXG4gICAgICB9LFxuICAgICAgZXJyb3I6IGZ1bmN0aW9uKHhocjogSlF1ZXJ5LmpxWEhSKSB7XG4gICAgICAgIHRoYXQuaGFuZGxlUmVxdWVzdEVycm9yKCdUaW1lIGVudHJ5IGltcG9ydCcsIHhocilcbiAgICAgICAgbGV0IGVycm9yczogc3RyaW5nW11cblxuICAgICAgICB0cnkge1xuICAgICAgICAgIGNvbnN0IG9SZXNwb25zZSA9IEpTT04ucGFyc2UoeGhyLnJlc3BvbnNlVGV4dClcbiAgICAgICAgICBlcnJvcnMgPSAodHlwZW9mIG9SZXNwb25zZS5lcnJvcnMgPT09ICd1bmRlZmluZWQnKSA/IFsnVW5rbm93biBlcnJvciddIDogb1Jlc3BvbnNlLmVycm9yc1xuICAgICAgICB9IGNhdGNoIChlKSB7XG4gICAgICAgICAgZXJyb3JzID0gWydUaGUgc2VydmVyIHJldHVybmVkIGFuIHVuZXhwZWN0ZWQgcmVzcG9uc2UnXVxuICAgICAgICB9XG5cbiAgICAgICAgY2FsbGJhY2soZXJyb3JzKVxuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbn1cbiIsICJpbXBvcnQgKiBhcyBtb2RlbHMgZnJvbSBcIi4vbW9kZWxzLmpzXCJcbmltcG9ydCAqIGFzIGRhdGV0aW1lIGZyb20gXCIuL2RhdGV0aW1lLmpzXCJcbmltcG9ydCB7UmVkbWluZUFQSVNlcnZpY2V9IGZyb20gXCIuL3NlcnZpY2VzLmpzXCI7XG5cbmRlY2xhcmUgY29uc3QgVDJSX1JFRE1JTkVfQVBJX0tFWTogc3RyaW5nO1xuXG4vLyBSZWRtaW5lIHNlcnZpY2UuXG5jb25zdCByZWRtaW5lU2VydmljZSA9IG5ldyBSZWRtaW5lQVBJU2VydmljZShUMlJfUkVETUlORV9BUElfS0VZKVxuXG5pbnRlcmZhY2UgRHJvcGRvd25PcHRpb24ge1xuICBpZDogbnVtYmVyIHwgc3RyaW5nLFxuICBuYW1lOiBzdHJpbmdcbn1cblxuaW50ZXJmYWNlIERyb3Bkb3duT3B0aW9uRGljdGlvbmFyeSB7XG4gIFtpbmRleDpzdHJpbmddOiBzdHJpbmdcbn1cblxuZnVuY3Rpb24gYnVpbGREcm9wZG93bkZyb21EaWN0aW9uYXJ5KGRhdGE6IHtcbiAgb3B0aW9uczogRHJvcGRvd25PcHRpb25EaWN0aW9uYXJ5LFxuICBhdHRyaWJ1dGVzPzogeyBbaW5kZXg6c3RyaW5nXTogc3RyaW5nIH1cbiAgcGxhY2Vob2xkZXI/OiBzdHJpbmdcbn0pOiBKUXVlcnk8SFRNTEVsZW1lbnQ+IHtcbiAgY29uc3QgJGVsID0gJCgnPHNlbGVjdCAvPicpXG4gIGNvbnN0IHBsYWNlaG9sZGVyID0gZGF0YS5wbGFjZWhvbGRlciB8fCBudWxsXG4gIGNvbnN0IGF0dHJpYnV0ZXMgPSBkYXRhLmF0dHJpYnV0ZXMgfHwgbnVsbFxuXG4gIGlmIChwbGFjZWhvbGRlcikge1xuICAgICRlbC5hcHBlbmQoYDxvcHRpb24gdmFsdWU9XCJcIj4ke3BsYWNlaG9sZGVyfTwvb3B0aW9uPmApXG4gIH1cblxuICBpZiAoYXR0cmlidXRlcykge1xuICAgICRlbC5hdHRyKGF0dHJpYnV0ZXMpXG4gIH1cblxuICBmb3IgKGNvbnN0IHZhbHVlIGluIGRhdGEub3B0aW9ucykge1xuICAgIGNvbnN0IGxhYmVsID0gZGF0YS5vcHRpb25zW3ZhbHVlXVxuICAgICRlbC5hcHBlbmQoYDxvcHRpb24gdmFsdWU9XCIke3ZhbHVlfVwiPiR7bGFiZWx9PC9vcHRpb24+YClcbiAgfVxuXG4gIHJldHVybiAkZWxcbn1cblxuZnVuY3Rpb24gYnVpbGREcm9wZG93bkZyb21SZWNvcmRzKGRhdGE6IHtcbiAgcmVjb3JkczogRHJvcGRvd25PcHRpb25bXSxcbiAgYXR0cmlidXRlcz86IHsgW2luZGV4OnN0cmluZ106IHN0cmluZyB9LFxuICBwbGFjZWhvbGRlcj86IHN0cmluZ1xufSkge1xuICBjb25zdCBvcHRpb25zID0ge30gYXMgRHJvcGRvd25PcHRpb25EaWN0aW9uYXJ5XG4gIGZvciAoY29uc3QgcmVjb3JkIG9mIGRhdGEucmVjb3Jkcykge1xuICAgIG9wdGlvbnNbcmVjb3JkLmlkLnRvU3RyaW5nKCldID0gcmVjb3JkLm5hbWVcbiAgfVxuXG4gIHJldHVybiBidWlsZERyb3Bkb3duRnJvbURpY3Rpb25hcnkoe1xuICAgIG9wdGlvbnM6IG9wdGlvbnMsXG4gICAgYXR0cmlidXRlczogZGF0YS5hdHRyaWJ1dGVzLFxuICAgIHBsYWNlaG9sZGVyOiBkYXRhLnBsYWNlaG9sZGVyXG4gIH0pXG59XG5cbmludGVyZmFjZSBXaWRnZXRJbml0Q2FsbGJhY2sge1xuICAoZWw6IEhUTUxFbGVtZW50IHwgSFRNTElucHV0RWxlbWVudCk6IHZvaWRcbn1cblxuLyoqXG4gKiBJbml0aWFsaXplcyBhbGwgd2lkZ2V0cyBpbiB0aGUgZ2l2ZW4gZWxlbWVudC5cbiAqXG4gKiBAcGFyYW0ge0hUTUxFbGVtZW50fSBlbFxuICovXG5leHBvcnQgZnVuY3Rpb24gaW5pdGlhbGl6ZShlbCA9IGRvY3VtZW50LmJvZHkpOiB2b2lkIHtcbiAgJChlbCkuZmluZCgnW2RhdGEtdDJyLXdpZGdldF0nKVxuICAgIC5lYWNoKGZ1bmN0aW9uICgpIHtcbiAgICAgIGNvbnN0IHdpZGdldExpc3QgPSB0aGlzLmdldEF0dHJpYnV0ZSgnZGF0YS10MnItd2lkZ2V0JylcbiAgICAgIGlmICghd2lkZ2V0TGlzdCkgcmV0dXJuXG5cbiAgICAgIGZvciAoY29uc3Qgd2lkZ2V0IG9mIHdpZGdldExpc3Quc3BsaXQoJyAnKSkge1xuICAgICAgICAvLyBJbml0aWFsaXplIG9uZSB3aWRnZXQgb25seSBvbmNlIHBlciBlbGVtZW50LlxuICAgICAgICBjb25zdCBmbGFnID0gYFdpZGdldCR7d2lkZ2V0fVJlYWR5YFxuICAgICAgICBpZiAodGhpcy5kYXRhc2V0W2ZsYWddID09ICd0cnVlJykge1xuICAgICAgICAgIGNvbnRpbnVlXG4gICAgICAgIH1cblxuXG4gICAgICAgIGxldCBpbml0aWFsaXplcjogV2lkZ2V0SW5pdENhbGxiYWNrXG4gICAgICAgIHN3aXRjaCAod2lkZ2V0KSB7XG4gICAgICAgICAgY2FzZSAnVG9vbHRpcCc6XG4gICAgICAgICAgICBpbml0aWFsaXplciA9IGluaXRUb29sdGlwXG4gICAgICAgICAgICBicmVha1xuXG4gICAgICAgICAgY2FzZSAnVG9nZ2xSb3cnOlxuICAgICAgICAgICAgaW5pdGlhbGl6ZXIgPSBpbml0VG9nZ2xSb3dcbiAgICAgICAgICAgIGJyZWFrXG5cbiAgICAgICAgICBjYXNlICdEdXJhdGlvbklucHV0JzpcbiAgICAgICAgICAgIGluaXRpYWxpemVyID0gaW5pdER1cmF0aW9uSW5wdXRcbiAgICAgICAgICAgIGJyZWFrXG5cbiAgICAgICAgICBjYXNlICdEdXJhdGlvblJvdW5kaW5nTWV0aG9kRHJvcGRvd24nOlxuICAgICAgICAgICAgaW5pdGlhbGl6ZXIgPSBpbml0RHVyYXRpb25Sb3VuZGluZ01ldGhvZERyb3Bkb3duXG4gICAgICAgICAgICBicmVha1xuXG4gICAgICAgICAgY2FzZSAnUmVkbWluZUFjdGl2aXR5RHJvcGRvd24nOlxuICAgICAgICAgICAgaW5pdGlhbGl6ZXIgPSBpbml0UmVkbWluZUFjdGl2aXR5RHJvcGRvd25cbiAgICAgICAgICAgIGJyZWFrXG5cbiAgICAgICAgICBjYXNlICdUb2dnbFdvcmtzcGFjZURyb3Bkb3duJzpcbiAgICAgICAgICAgIGluaXRpYWxpemVyID0gaW5pdFRvZ2dsV29ya3NwYWNlRHJvcGRvd25cbiAgICAgICAgICAgIGJyZWFrXG5cbiAgICAgICAgICBkZWZhdWx0OlxuICAgICAgICAgICAgdGhyb3cgbmV3IEVycm9yKGBVbnJlY29nbml6ZWQgd2lkZ2V0OiAke3dpZGdldH1gKVxuICAgICAgICB9XG5cbiAgICAgICAgdGhpcy5kYXRhc2V0W2ZsYWddID0gJ3RydWUnXG4gICAgICAgIHRoaXMuY2xhc3NMaXN0LmFkZChgdDJyLXdpZGdldC0ke3dpZGdldH1gKVxuICAgICAgICBpbml0aWFsaXplcih0aGlzKVxuICAgICAgfVxuICAgIH0pO1xufVxuXG5mdW5jdGlvbiBpbml0VG9vbHRpcChlbDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgJChlbCkudG9vbHRpcCgpO1xufVxuXG5mdW5jdGlvbiBpbml0VG9nZ2xSb3coZWw6IEhUTUxFbGVtZW50KTogdm9pZCB7XG4gIGNvbnN0ICRlbCA9ICQoZWwpO1xuXG4gIC8vIElmIGNoZWNrYm94IGNoYW5nZXMsIHVwZGF0ZSB0b3RhbHMuXG4gICRlbC5maW5kKCcuY2ItaW1wb3J0JylcbiAgICAub24oJ2NoYW5nZScsIGZ1bmN0aW9uICgpIHtcbiAgICAgIGNvbnN0ICRjaGVja2JveCA9ICQodGhpcyk7XG4gICAgICBjb25zdCAkdHIgPSAkY2hlY2tib3guY2xvc2VzdCgndHInKTtcblxuICAgICAgLy8gSWYgdGhlIHJvdyBpcyBtYXJrZWQgZm9yIGltcG9ydCwgbWFrZSBmaWVsZHMgcmVxdWlyZWQuXG4gICAgICBpZiAoJGNoZWNrYm94LmlzKCc6Y2hlY2tlZCcpKSB7XG4gICAgICAgICR0ci5maW5kKCc6aW5wdXQnKVxuICAgICAgICAgIC5ub3QoJy5jYi1pbXBvcnQnKVxuICAgICAgICAgIC5yZW1vdmVBdHRyKCdkaXNhYmxlZCcpXG4gICAgICAgICAgLmF0dHIoJ3JlcXVpcmVkJywgJ3JlcXVpcmVkJyk7XG4gICAgICB9XG4gICAgICAvLyBPdGhlcndpc2UsIHRoZSBmaWVsZHMgYXJlIGRpc2FibGVkLlxuICAgICAgZWxzZSB7XG4gICAgICAgICR0ci5maW5kKCc6aW5wdXQnKVxuICAgICAgICAgIC5ub3QoJy5jYi1pbXBvcnQnKVxuICAgICAgICAgIC5yZW1vdmVBdHRyKCdyZXF1aXJlZCcpXG4gICAgICAgICAgLmF0dHIoJ2Rpc2FibGVkJywgJ2Rpc2FibGVkJylcbiAgICAgIH1cbiAgICB9KVxuICAgIC50cmlnZ2VyKCdjaGFuZ2UnKVxuXG4gICRlbC5maW5kKCc6aW5wdXQnKS50b29sdGlwKClcbn1cblxuZnVuY3Rpb24gaW5pdER1cmF0aW9uSW5wdXQoZWw6IEhUTUxFbGVtZW50KTogdm9pZCB7XG4gIGNvbnN0IGlucHV0ID0gZWwgYXMgSFRNTElucHV0RWxlbWVudFxuICBjb25zdCAkZWwgPSAkKGVsKTtcblxuICAkZWxcbiAgICAub24oJ2lucHV0JywgZnVuY3Rpb24oKSB7XG4gICAgICBjb25zdCB2YWwgPSAkZWwudmFsKCkgYXMgc3RyaW5nXG4gICAgICB0cnkge1xuICAgICAgICAvLyBJZiBhIGR1cmF0aW9uIG9iamVjdCBjb3VsZCBiZSBjcmVhdGVkLCB0aGVuIHRoZSB0aW1lIGlzIHZhbGlkLlxuICAgICAgICBuZXcgZGF0ZXRpbWUuRHVyYXRpb24odmFsKVxuICAgICAgICBpbnB1dC5zZXRDdXN0b21WYWxpZGl0eSgnJylcbiAgICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgICAgaW5wdXQuc2V0Q3VzdG9tVmFsaWRpdHkoKGUgYXMgRXJyb3IpLm1lc3NhZ2UpXG4gICAgICB9XG4gICAgfSlcbiAgICAvLyBVcGRhdGUgdG90YWxzIGFzIHRoZSB1c2VyIHVwZGF0ZXMgaG91cnMuXG4gICAgLm9uKCdrZXl1cCcsIGZ1bmN0aW9uIChlKSB7XG4gICAgICBjb25zdCAkaW5wdXQgPSAkKHRoaXMpXG4gICAgICBjb25zdCBkdXIgPSBuZXcgZGF0ZXRpbWUuRHVyYXRpb24oKVxuXG4gICAgICAvLyBEZXRlY3QgY3VycmVudCBkdXJhdGlvbi5cbiAgICAgIHRyeSB7XG4gICAgICAgIGR1ci5zZXRISE1NKCgkaW5wdXQudmFsKCkgYXMgc3RyaW5nKSk7XG4gICAgICB9IGNhdGNoKGUpIHtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuXG4gICAgICAvLyBSb3VuZCB0byB0aGUgbmVhcmVzdCA1IG1pbnV0ZXMgb3IgMTUgbWludXRlcy5cbiAgICAgIGNvbnN0IG1tID0gZHVyLm1pbnV0ZXMgJSA2MFxuICAgICAgY29uc3Qgc3RlcCA9IGUuc2hpZnRLZXkgPyAxNSA6IDVcbiAgICAgIGxldCBkZWx0YSA9IDBcblxuICAgICAgLy8gT24gXCJVcFwiIHByZXNzLlxuICAgICAgaWYgKGUua2V5ID09PSAnQXJyb3dVcCcpIHtcbiAgICAgICAgZGVsdGEgPSBzdGVwIC0gKG1tICUgc3RlcCk7XG4gICAgICAgIGR1ci5hZGQobmV3IGRhdGV0aW1lLkR1cmF0aW9uKGRlbHRhICogNjApKTtcbiAgICAgIH1cbiAgICAgIC8vIE9uIFwiRG93blwiIHByZXNzLlxuICAgICAgZWxzZSBpZiAoZS5rZXkgPT09ICdBcnJvd0Rvd24nKSB7XG4gICAgICAgIGRlbHRhID0gKG1tICUgc3RlcCkgfHwgc3RlcDtcbiAgICAgICAgZHVyLnN1YihuZXcgZGF0ZXRpbWUuRHVyYXRpb24oZGVsdGEgKiA2MCkpO1xuICAgICAgfVxuICAgICAgLy8gRG8gbm90aGluZy5cbiAgICAgIGVsc2Uge1xuICAgICAgICByZXR1cm5cbiAgICAgIH1cblxuICAgICAgLy8gVXBkYXRlIHZhbHVlIGluIHRoZSBpbnB1dCBmaWVsZC5cbiAgICAgICQodGhpcykudmFsKGR1ci5hc0hITU0oKSkudHJpZ2dlcignaW5wdXQnKS50cmlnZ2VyKCdzZWxlY3QnKTtcbiAgICB9KVxuICAgIC5vbignY2hhbmdlJywgZnVuY3Rpb24gKCkge1xuICAgICAgY29uc3QgJGlucHV0ID0gJCh0aGlzKVxuICAgICAgY29uc3QgdmFsdWUgPSAkaW5wdXQudmFsKClcbiAgICAgIGNvbnN0IGR1ciA9IG5ldyBkYXRldGltZS5EdXJhdGlvbigpXG5cbiAgICAgIC8vIERldGVybWluZSB0aGUgdmlzaWJsZSB2YWx1ZS5cbiAgICAgIHRyeSB7XG4gICAgICAgIGR1ci5zZXRISE1NKHZhbHVlIGFzIHN0cmluZylcbiAgICAgIH0gY2F0Y2goZSkge1xuICAgICAgICBjb25zb2xlLmRlYnVnKGBDb3VsZCBub3QgdW5kZXJzdGFuZCB0aW1lOiAke3ZhbHVlfWApXG4gICAgICB9XG5cbiAgICAgIC8vIFVwZGF0ZSB0aGUgdmlzaWJsZSB2YWx1ZSBhbmQgdGhlIHRvdGFscy5cbiAgICAgICRpbnB1dC52YWwoZHVyLmFzSEhNTSgpKVxuICAgIH0pO1xufVxuXG5mdW5jdGlvbiBpbml0RHVyYXRpb25Sb3VuZGluZ01ldGhvZERyb3Bkb3duKGVsOiBIVE1MRWxlbWVudCk6IHZvaWQge1xuICBjb25zdCAkZWwgPSAkKGVsKTtcblxuICAvLyBQcmVwYXJlIHJvdW5kaW5nIG9wdGlvbnMuXG4gIGNvbnN0IG9wdGlvbnM6IERyb3Bkb3duT3B0aW9uRGljdGlvbmFyeSA9IHt9XG4gIG9wdGlvbnNbZGF0ZXRpbWUuRHVyYXRpb25Sb3VuZGluZ01ldGhvZC5SZWd1bGFyXSA9ICdSb3VuZCBvZmYnXG4gIG9wdGlvbnNbZGF0ZXRpbWUuRHVyYXRpb25Sb3VuZGluZ01ldGhvZC5VcF0gPSAnUm91bmQgdXAnXG4gIG9wdGlvbnNbZGF0ZXRpbWUuRHVyYXRpb25Sb3VuZGluZ01ldGhvZC5Eb3duXSA9ICdSb3VuZCBkb3duJ1xuXG4gIC8vIEdlbmVyYXRlIGEgU0VMRUNUIGVsZW1lbnQgYW5kIHVzZSBpdCdzIG9wdGlvbnMuXG4gIGNvbnN0ICRzZWxlY3QgPSBidWlsZERyb3Bkb3duRnJvbURpY3Rpb25hcnkoe1xuICAgIHBsYWNlaG9sZGVyOiAnRG9uXFwndCByb3VuZCcsXG4gICAgb3B0aW9uczogb3B0aW9uc1xuICB9KTtcblxuICAkZWwuYXBwZW5kKCRzZWxlY3QuZmluZCgnb3B0aW9uJykpO1xufVxuXG5mdW5jdGlvbiBpbml0UmVkbWluZUFjdGl2aXR5RHJvcGRvd24oZWw6IEhUTUxFbGVtZW50KTogdm9pZCB7XG4gIGNvbnN0ICRlbCA9ICQoZWwpXG4gIHJlZG1pbmVTZXJ2aWNlLmdldFRpbWVFbnRyeUFjdGl2aXRpZXMoKGFjdGl2aXRpZXM6IERyb3Bkb3duT3B0aW9uW10gfCBudWxsKSA9PiB7XG4gICAgaWYgKGFjdGl2aXRpZXMgPT09IG51bGwpIHJldHVyblxuXG4gICAgLy8gR2VuZXJhdGUgYSBTRUxFQ1QgZWxlbWVudCBhbmQgdXNlIGl0cyBvcHRpb25zLlxuICAgIGNvbnN0ICRzZWxlY3QgPSBidWlsZERyb3Bkb3duRnJvbVJlY29yZHMoe1xuICAgICAgcGxhY2Vob2xkZXI6ICRlbC5kYXRhKCdwbGFjZWhvbGRlcicpLFxuICAgICAgcmVjb3JkczogYWN0aXZpdGllc1xuICAgIH0pO1xuXG4gICAgJGVsLmFwcGVuZCgkc2VsZWN0LmZpbmQoJ29wdGlvbicpKS52YWwoJycpO1xuXG4gICAgY29uc3QgdmFsdWUgPSAkZWwuZGF0YSgnc2VsZWN0ZWQnKSB8fCAnJztcbiAgICAkZWwudmFsKHZhbHVlKS5yZW1vdmVEYXRhKCdzZWxlY3RlZCcpO1xuICB9KVxufVxuXG5mdW5jdGlvbiBpbml0VG9nZ2xXb3Jrc3BhY2VEcm9wZG93bihlbDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgY29uc3QgJGVsID0gJChlbCk7XG4gIHJlZG1pbmVTZXJ2aWNlLmdldFRvZ2dsV29ya3NwYWNlcygod29ya3NwYWNlczogbW9kZWxzLlRvZ2dsV29ya3NwYWNlW10gfCBudWxsKSA9PiB7XG4gICAgaWYgKHdvcmtzcGFjZXMgPT09IG51bGwpIHJldHVyblxuXG4gICAgLy8gR2VuZXJhdGUgYSBTRUxFQ1QgZWxlbWVudCBhbmQgdXNlIGl0cyBvcHRpb25zLlxuICAgIGNvbnN0ICRzZWxlY3QgPSBidWlsZERyb3Bkb3duRnJvbVJlY29yZHMoe1xuICAgICAgcGxhY2Vob2xkZXI6ICRlbC5kYXRhKCdwbGFjZWhvbGRlcicpIGFzIHN0cmluZyxcbiAgICAgIHJlY29yZHM6IHdvcmtzcGFjZXMgYXMgRHJvcGRvd25PcHRpb25bXVxuICAgIH0pXG5cbiAgICAkZWwuYXBwZW5kKCRzZWxlY3QuZmluZCgnb3B0aW9uJykpXG5cbiAgICAvLyBNb3ZlZCBvcHRpb25zIGtlZXAgdGhlaXIgc2VsZWN0ZWQgc3RhdGUsIHdoaWNoIHdvdWxkIHNlbGVjdCB0aGUgbGFzdFxuICAgIC8vIHdvcmtzcGFjZTsgYWx3YXlzIHNldCB0aGUgdmFsdWUuIFdpdGhvdXQgYSBzYXZlZCBvbmUsIHNob3cgYWxsLlxuICAgIGNvbnN0IHZhbHVlID0gJGVsLmRhdGEoJ3NlbGVjdGVkJylcbiAgICAkZWwudmFsKHZhbHVlID8/ICcnKS5kYXRhKCdzZWxlY3RlZCcsIG51bGwpXG4gIH0pO1xufVxuIiwgImltcG9ydCAqIGFzIG1vZGVscyBmcm9tICcuL21vZGVscy5qcydcbmltcG9ydCAqIGFzIHV0aWxzIGZyb20gJy4vdXRpbHMuanMnXG5pbXBvcnQgKiBhcyBkYXRldGltZSBmcm9tICcuL2RhdGV0aW1lLmpzJ1xuXG5kZWNsYXJlIGNvbnN0IFQyUl9CVVRUT05fQUNUSU9OUzogc3RyaW5nXG5kZWNsYXJlIGNvbnN0IGNvbnRleHRNZW51UmlnaHRDbGljazogeyAoKTogdm9pZCB9XG5cbmV4cG9ydCBmdW5jdGlvbiByZW5kZXJSZWRtaW5lUHJvamVjdExhYmVsKHByb2plY3Q6IG1vZGVscy5Qcm9qZWN0KTogc3RyaW5nIHtcbiAgY29uc3QgY2xhc3NlcyA9IFsncHJvamVjdCddO1xuICBpZiAocHJvamVjdC5zdGF0dXMgIT0gMSkge1xuICAgIGNsYXNzZXMucHVzaCgnY2xvc2VkJylcbiAgfVxuXG4gIHJldHVybiAnPGEgaHJlZj1cIicgKyBwcm9qZWN0LnBhdGggKyAnXCIgY2xhc3M9XCInICsgY2xhc3Nlcy5qb2luKCcgJykgKyAnXCIgdGFyZ2V0PVwiX2JsYW5rXCI+PHN0cm9uZz4nXG4gICAgKyB1dGlscy5odG1sRW50aXR5RW5jb2RlKHByb2plY3QubmFtZSlcbiAgICArICc8L3N0cm9uZz48L2E+Jztcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHJlbmRlclJlZG1pbmVQcm9qZWN0U3R1YkxhYmVsKCk6IHN0cmluZyB7XG4gIHJldHVybiAnPHNwYW4gY2xhc3M9XCJwcm9qZWN0XCI+PHN0cm9uZz4tPC9zdHJvbmc+PC9zcGFuPidcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHJlbmRlclJlZG1pbmVJc3N1ZUxhYmVsKGlzc3VlOiBtb2RlbHMuSXNzdWUpOiBzdHJpbmcge1xuICBjb25zdCBjbGFzc2VzID0gWydpc3N1ZSddXG4gIGlmIChpc3N1ZS5pc19jbG9zZWQpIHtcbiAgICBjbGFzc2VzLnB1c2goJ2Nsb3NlZCcpXG4gIH1cblxuICByZXR1cm4gJzxhIGhyZWY9XCInICsgaXNzdWUucGF0aCArICdcIiBjbGFzcz1cIicgKyBjbGFzc2VzLmpvaW4oJyAnKSArICdcIiB0YXJnZXQ9XCJfYmxhbmtcIj4nXG4gICAgKyB1dGlscy5odG1sRW50aXR5RW5jb2RlKGlzc3VlID8gaXNzdWUudHJhY2tlci5uYW1lIDogJy0nKVxuICAgICsgdXRpbHMuaHRtbEVudGl0eUVuY29kZShpc3N1ZSA/ICcgIycgKyBpc3N1ZS5pZCA6ICcnKVxuICAgICsgdXRpbHMuaHRtbEVudGl0eUVuY29kZShpc3N1ZS5zdWJqZWN0ID8gJzogJyArIGlzc3VlLnN1YmplY3QgOiAnJylcbiAgICArICc8L2E+J1xufVxuXG5leHBvcnQgZnVuY3Rpb24gcmVuZGVyUmVkbWluZUlzc3VlU3R1YkxhYmVsKGlzc3VlSWQ6IG51bWJlciB8IG51bGwpOiBzdHJpbmcge1xuICBpZiAoIWlzc3VlSWQpIHtcbiAgICByZXR1cm4gJ1Vua25vd24nXG4gIH1cblxuICByZXR1cm4gJyMnICsgaXNzdWVJZC50b1N0cmluZygpICsgJzogLSdcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHJlbmRlclRvZ2dsUm93KGRhdGE6IG1vZGVscy5Ub2dnbFRpbWVFbnRyeSk6IEpRdWVyeTxIVE1MRWxlbWVudD4ge1xuICBjb25zdCBpc3N1ZSA9IGRhdGEuaXNzdWVcbiAgY29uc3QgaXNzdWVMYWJlbDogc3RyaW5nID0gaXNzdWUgPyByZW5kZXJSZWRtaW5lSXNzdWVMYWJlbChpc3N1ZSkgOiByZW5kZXJSZWRtaW5lSXNzdWVTdHViTGFiZWwoZGF0YS5pc3N1ZV9pZClcbiAgY29uc3QgcHJvamVjdCA9IGRhdGEucHJvamVjdCB8fCBudWxsXG4gIGNvbnN0IHByb2plY3RMYWJlbCA9IHByb2plY3QgPyByZW5kZXJSZWRtaW5lUHJvamVjdExhYmVsKHByb2plY3QpIDogcmVuZGVyUmVkbWluZVByb2plY3RTdHViTGFiZWwoKVxuICBjb25zdCBvRHVyYXRpb24gPSBkYXRhLmR1cmF0aW9uIGFzIGRhdGV0aW1lLkR1cmF0aW9uXG4gIGNvbnN0IHJEdXJhdGlvbiA9IGRhdGEucm91bmRlZER1cmF0aW9uIGFzIGRhdGV0aW1lLkR1cmF0aW9uXG5cbiAgY29uc3QgbWFya3VwID0gJzx0ciBkYXRhLXQyci13aWRnZXQ9XCJUb2dnbFJvd1wiPidcbiAgICArICc8dGQgY2xhc3M9XCJjaGVja2JveFwiPjxpbnB1dCBjbGFzcz1cImNiLWltcG9ydFwiIHR5cGU9XCJjaGVja2JveFwiIHZhbHVlPVwiMVwiIHRpdGxlPVwiQ2hlY2sgdGhpcyBib3ggaWYgeW91IHdhbnQgdG8gaW1wb3J0IHRoaXMgZW50cnkuXCIgLz48L3RkPidcbiAgICArICc8dGQgY2xhc3M9XCJzdGF0dXNcIj48L3RkPidcbiAgICArICc8dGQgY2xhc3M9XCJpc3N1ZVwiPidcbiAgICArICc8aW5wdXQgZGF0YS1wcm9wZXJ0eT1cImlzc3VlX2lkXCIgdHlwZT1cImhpZGRlblwiICdcbiAgICArICdkYXRhLXZhbHVlPVwiJyArIHV0aWxzLmh0bWxFbnRpdHlFbmNvZGUoaXNzdWUgPyBpc3N1ZS5pZC50b1N0cmluZygpIDogJycpICsgJ1wiICdcbiAgICArICd2YWx1ZT1cIicgKyB1dGlscy5odG1sRW50aXR5RW5jb2RlKGlzc3VlID8gaXNzdWUuaWQudG9TdHJpbmcoKSA6ICcnKSArICdcIiAvPidcbiAgICArIHByb2plY3RMYWJlbCArICc8YnIgLz4nICsgaXNzdWVMYWJlbFxuICAgICsgJzwvdGQ+J1xuICAgICsgJzx0ZCBjbGFzcz1cImNvbW1lbnRzXCI+J1xuICAgICsgJzxpbnB1dCBkYXRhLXByb3BlcnR5PVwiY29tbWVudHNcIiB0eXBlPVwidGV4dFwiIHZhbHVlPVwiJyArIHV0aWxzLmh0bWxFbnRpdHlFbmNvZGUoZGF0YS5jb21tZW50cykgKyAnXCIgbWF4bGVuZ3RoPVwiMjU1XCIgLz4nXG4gICAgKyAnPC90ZD4nXG4gICAgKyAnPHRkIGNsYXNzPVwiYWN0aXZpdHlcIj4nXG4gICAgKyAnPHNlbGVjdCBkYXRhLXByb3BlcnR5PVwiYWN0aXZpdHlfaWRcIiByZXF1aXJlZD1cInJlcXVpcmVkXCIgZGF0YS1wbGFjZWhvbGRlcj1cIi1cIiBkYXRhLXQyci13aWRnZXQ9XCJSZWRtaW5lQWN0aXZpdHlEcm9wZG93blwiPjwvc2VsZWN0PidcbiAgICArICc8L3RkPidcbiAgICArICc8dGQgY2xhc3M9XCJob3Vyc1wiPidcbiAgICArICc8aW5wdXQgZGF0YS1wcm9wZXJ0eT1cImhvdXJzXCIgcmVxdWlyZWQ9XCJyZXF1aXJlZFwiIGRhdGEtdDJyLXdpZGdldD1cIkR1cmF0aW9uSW5wdXRcIiB0eXBlPVwidGV4dFwiIHRpdGxlPVwiVmFsdWUgYXMgb24gVG9nZ2wgaXMgJyArIG9EdXJhdGlvbi5hc0hITU0oKSArICcuXCIgdmFsdWU9XCInICsgckR1cmF0aW9uLmFzSEhNTSgpICsgJ1wiIHNpemU9XCI2XCIgbWF4bGVuZ3RoPVwiNVwiIC8+J1xuICAgICsgJzwvdGQ+J1xuICAgICsgJzwvdHI+JztcblxuICAvLyBBdHRhY2ggdGhlIGVudHJ5IGZvciByZWZlcmVuY2UuXG4gIGNvbnN0ICR0ciA9ICQobWFya3VwKTtcbiAgJHRyLmRhdGEoJ3Qyci5lbnRyeScsIGRhdGEpO1xuXG4gIGxldCBzdGF0dXNMYWJlbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbFxuXG4gIHN3aXRjaCAoZGF0YS5zdGF0dXMpIHtcbiAgICBjYXNlICdwZW5kaW5nJzpcbiAgICAgIGlmIChkYXRhLmVycm9ycy5sZW5ndGggPiAwKSB7XG4gICAgICAgICR0ci5hZGRDbGFzcygndDJyLWVycm9yJyk7XG4gICAgICAgICR0ci5maW5kKCc6aW5wdXQnKS5hdHRyKCdkaXNhYmxlZCcsICdkaXNhYmxlZCcpO1xuICAgICAgICBzdGF0dXNMYWJlbCA9IHJlbmRlckltcG9ydFN0YXR1c0xhYmVsKCdJbnZhbGlkJywgZGF0YS5lcnJvcnMuam9pbihcIlxcblwiKSwgJ2Vycm9yJylcbiAgICAgIH1cbiAgICAgIGJyZWFrO1xuXG4gICAgY2FzZSAnaW1wb3J0ZWQnOlxuICAgICAgJHRyLmZpbmQoJy5jYi1pbXBvcnQnKS5yZW1vdmVBdHRyKCdjaGVja2VkJyk7XG4gICAgICAkdHIuYWRkQ2xhc3MoJ3Qyci1zdWNjZXNzJyk7XG4gICAgICAkdHIuZmluZCgnOmlucHV0JykuYXR0cignZGlzYWJsZWQnLCAnZGlzYWJsZWQnKTtcbiAgICAgIHN0YXR1c0xhYmVsID0gcmVuZGVySW1wb3J0U3RhdHVzTGFiZWwoJ0ltcG9ydGVkJylcbiAgICAgIGJyZWFrO1xuXG4gICAgY2FzZSAncnVubmluZyc6XG4gICAgICAkdHIuYWRkQ2xhc3MoJ3Qyci1ydW5uaW5nJyk7XG4gICAgICAkdHIuZmluZCgnOmlucHV0JykuYXR0cignZGlzYWJsZWQnLCAnZGlzYWJsZWQnKTtcbiAgICAgIHN0YXR1c0xhYmVsID0gcmVuZGVySW1wb3J0U3RhdHVzTGFiZWwoXG4gICAgICAgICdSdW5uaW5nJyxcbiAgICAgICAgJ1RoZSB0aW1lciBpcyBzdGlsbCBydW5uaW5nIG9uIFRvZ2dsLicsXG4gICAgICAgICdlcnJvcidcbiAgICAgIClcbiAgICAgIGJyZWFrO1xuXG4gICAgZGVmYXVsdDpcbiAgICAgIHRocm93IG5ldyBFcnJvcihgVW5yZWNvZ25pemVkIHN0YXR1czogJHtkYXRhLnN0YXR1c30uYClcbiAgfVxuXG4gIGlmIChzdGF0dXNMYWJlbCkge1xuICAgICR0ci5maW5kKCd0ZC5zdGF0dXMnKS5odG1sKHN0YXR1c0xhYmVsKVxuICB9XG5cbiAgcmV0dXJuICR0cjtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHJlbmRlclJlZG1pbmVSb3coZGF0YTogbW9kZWxzLlRpbWVFbnRyeSk6IEpRdWVyeTxIVE1MRWxlbWVudD4ge1xuICBjb25zdCBpc3N1ZSA9IGRhdGEuaXNzdWVcbiAgY29uc3QgaXNzdWVMYWJlbCA9IHJlbmRlclJlZG1pbmVJc3N1ZUxhYmVsKGlzc3VlKVxuICBjb25zdCBwcm9qZWN0ID0gZGF0YS5wcm9qZWN0XG4gIGNvbnN0IHByb2plY3RMYWJlbCA9IHJlbmRlclJlZG1pbmVQcm9qZWN0TGFiZWwocHJvamVjdClcbiAgY29uc3Qgb0R1cmF0aW9uID0gZGF0YS5kdXJhdGlvblxuICBvRHVyYXRpb24ucm91bmRUbygxLCBkYXRldGltZS5EdXJhdGlvblJvdW5kaW5nTWV0aG9kLlVwKVxuXG4gIGNvbnN0IG1hcmt1cCA9ICc8dHIgaWQ9XCJ0aW1lLWVudHJ5LScgKyBkYXRhLmlkICsgJ1wiICBjbGFzcz1cInRpbWUtZW50cnkgaGFzY29udGV4dG1lbnVcIj4nXG4gICAgKyAnPHRkIGNsYXNzPVwic3ViamVjdFwiPidcbiAgICArIHByb2plY3RMYWJlbCArICc8YnIgLz4nICsgaXNzdWVMYWJlbFxuICAgICsgJzxpbnB1dCB0eXBlPVwiY2hlY2tib3hcIiBuYW1lPVwiaWRzW11cIiB2YWx1ZT1cIicgKyBkYXRhLmlkICsgJ1wiIGhpZGRlbiAvPidcbiAgICArICc8L3RkPidcbiAgICArICc8dGQgY2xhc3M9XCJjb21tZW50c1wiPicgKyB1dGlscy5odG1sRW50aXR5RW5jb2RlKGRhdGEuY29tbWVudHMpICsgJzwvdGQ+J1xuICAgICsgJzx0ZCBjbGFzcz1cImFjdGl2aXR5XCI+JyArIHV0aWxzLmh0bWxFbnRpdHlFbmNvZGUoZGF0YS5hY3Rpdml0eS5uYW1lKSArICc8L3RkPidcbiAgICArICc8dGQgY2xhc3M9XCJob3Vyc1wiPicgKyBvRHVyYXRpb24uYXNISE1NKCkgKyAnPC90ZD4nXG4gICAgKyAnPHRkIGNsYXNzPVwiYnV0dG9uc1wiPicgKyBUMlJfQlVUVE9OX0FDVElPTlMgKyAnPC90ZD4nXG4gICAgKyAnPC90cj4nO1xuXG4gIGNvbnN0ICR0ciA9ICQobWFya3VwKVxuICAkdHIuZmluZCgnLmpzLWNvbnRleHRtZW51Jykub24oJ2NsaWNrJywgY29udGV4dE1lbnVSaWdodENsaWNrKVxuXG4gIHJldHVybiAkdHJcbn1cblxuLyoqXG4gKiBSZXR1cm5zIGFuIGltcG9ydCBzdGF0dXMgbGFiZWwgZWxlbWVudC5cbiAqXG4gKiBAcGFyYW0ge3N0cmluZ30gbGFiZWxcbiAqICAgQSBsYWJlbC5cbiAqIEBwYXJhbSB7c3RyaW5nfSBkZXNjcmlwdGlvblxuICogICBBIGRlc2NyaXB0aW9uIChkaXNwbGF5ZWQgYXMgdG9vbHRpcCkuXG4gKiBAcGFyYW0ge3N0cmluZ30gaWNvblxuICogICBBbiBpY29uLiBPbmUgb2YgY2hlY2tlZCwgZXJyb3IsIHdhcm4uXG4gKlxuICogQHJldHVybiB7SFRNTEVsZW1lbnR9XG4gKiAgIEEgc3BhbiBlbGVtZW50LlxuICovXG5leHBvcnQgZnVuY3Rpb24gcmVuZGVySW1wb3J0U3RhdHVzTGFiZWwoXG4gIGxhYmVsOiBzdHJpbmcsXG4gIGRlc2NyaXB0aW9uOiBzdHJpbmcgfCBudWxsID0gbnVsbCxcbiAgaWNvbiA9ICdjaGVja2VkJ1xuKTogSFRNTEVsZW1lbnQge1xuICBjb25zdCBlbCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKVxuXG4gIGVsLmlubmVySFRNTCA9IGxhYmVsXG4gIGVsLmRhdGFzZXQudDJyV2lkZ2V0ID0gJ1Rvb2x0aXAnXG4gIGVsLmNsYXNzTGlzdC5hZGQoJ2ljb24nLCBgaWNvbi0ke2ljb259YClcbiAgaWYgKGRlc2NyaXB0aW9uKSB7XG4gICAgZWwuc2V0QXR0cmlidXRlKCd0aXRsZScsIGRlc2NyaXB0aW9uKVxuICB9XG5cbiAgcmV0dXJuIGVsXG59XG4iLCAiZGVjbGFyZSBjb25zdCBUMlJfUkVETUlORV9BUElfS0VZOiBzdHJpbmdcblxuaW1wb3J0IHtMb2NhbFN0b3JhZ2V9IGZyb20gXCIuL3Qyci9zdG9yYWdlLmpzXCJcbmltcG9ydCB7dHJhbnNsYXRlIGFzIHR9IGZyb20gXCIuL3Qyci9pMThuLmpzXCJcbmltcG9ydCB7UmVkbWluZUFQSVNlcnZpY2V9IGZyb20gXCIuL3Qyci9zZXJ2aWNlcy5qc1wiXG5pbXBvcnQgKiBhcyB3aWRnZXQgZnJvbSBcIi4vdDJyL3dpZGdldHMuanNcIlxuaW1wb3J0ICogYXMgbW9kZWxzIGZyb20gXCIuL3Qyci9tb2RlbHMuanNcIlxuaW1wb3J0ICogYXMgcmVuZGVyZXJzIGZyb20gXCIuL3Qyci9yZW5kZXJlcnMuanNcIlxuaW1wb3J0ICogYXMgZGF0ZXRpbWUgZnJvbSBcIi4vdDJyL2RhdGV0aW1lLmpzXCJcbmltcG9ydCAqIGFzIHV0aWxzIGZyb20gXCIuL3Qyci91dGlscy5qc1wiXG5pbXBvcnQgKiBhcyBmbGFzaCBmcm9tIFwiLi90MnIvZmxhc2guanNcIlxuXG4vKipcbiAqIFRoZSAnSW1wb3J0IHRvIFJlZG1pbmUnIGZvcm0uXG4gKi9cbmNsYXNzIEltcG9ydEZvcm0ge1xuICByZWFkb25seSBlbGVtZW50OiBKUXVlcnk8SFRNTEVsZW1lbnQ+XG4gIHJlYWRvbmx5IGltcG9ydEJ1dHRvbjogSlF1ZXJ5PEhUTUxFbGVtZW50PlxuICBwcml2YXRlIGZpbHRlckZvcm06IEZpbHRlckZvcm1cbiAgcHJpdmF0ZSByZWRtaW5lQVBJOiBSZWRtaW5lQVBJU2VydmljZVxuICBwcml2YXRlIHJlZG1pbmVSZXBvcnQ6IFJlZG1pbmVSZXBvcnRcbiAgcHJpdmF0ZSB0b2dnbFJlcG9ydDogVG9nZ2xSZXBvcnRcblxuICBwdWJsaWMgY29uc3RydWN0b3IoXG4gICAgZWxlbWVudDogSFRNTEVsZW1lbnQsXG4gICAgZmlsdGVyRm9ybTogRmlsdGVyRm9ybSxcbiAgICByZWRtaW5lQVBJOiBSZWRtaW5lQVBJU2VydmljZSxcbiAgICByZWRtaW5lUmVwb3J0OiBSZWRtaW5lUmVwb3J0LFxuICAgIHRvZ2dsUmVwb3J0OiBUb2dnbFJlcG9ydFxuICApIHtcbiAgICBjb25zdCB0aGF0ID0gdGhpc1xuICAgIHRoaXMuZWxlbWVudCA9ICQoZWxlbWVudClcbiAgICB0aGlzLmltcG9ydEJ1dHRvbiA9IHRoaXMuZWxlbWVudC5maW5kKCcjYnRuLWltcG9ydCcpXG5cbiAgICB0aGlzLmZpbHRlckZvcm0gPSBmaWx0ZXJGb3JtXG4gICAgdGhpcy5yZWRtaW5lQVBJID0gcmVkbWluZUFQSVxuICAgIHRoaXMucmVkbWluZVJlcG9ydCA9IHJlZG1pbmVSZXBvcnRcbiAgICB0aGlzLnRvZ2dsUmVwb3J0ID0gdG9nZ2xSZXBvcnRcblxuICAgIHRoaXMuZmlsdGVyRm9ybS5ldmVudE1hbmFnZXIub24oJ3ByZVN1Ym1pdCcsIGZ1bmN0aW9uKCkge1xuICAgICAgdGhhdC5kaXNhYmxlKClcbiAgICB9KVxuXG4gICAgdGhpcy5maWx0ZXJGb3JtLmV2ZW50TWFuYWdlci5vbigncG9zdFN1Ym1pdCcsIGZ1bmN0aW9uKCkge1xuICAgICAgdGhhdC5lbmFibGUoKVxuICAgIH0pXG5cbiAgICB0aGlzLmVsZW1lbnQub24oJ3N1Ym1pdCcsICgpID0+IHtcbiAgICAgIHRoYXQub25TdWJtaXQoKVxuICAgICAgcmV0dXJuIGZhbHNlXG4gICAgfSlcbiAgfVxuXG4gIHB1YmxpYyBvblN1Ym1pdCgpIHtcbiAgICBjb25zdCB0aGF0ID0gdGhpc1xuICAgIGNvbnN0IGZpbHRlckZvcm1WYWx1ZXMgPSB0aGlzLmZpbHRlckZvcm0uZ2V0VmFsdWVzKClcblxuICAgIGlmICghY29uZmlybSh0KCd0MnIuaW1wb3J0X2NvbmZpcm1hdGlvbicpKSkge1xuICAgICAgcmV0dXJuXG4gICAgfVxuXG4gICAgdGhpcy5kaXNhYmxlKClcbiAgICBmbGFzaC5jbGVhcigpXG5cbiAgICAvLyBJZiBubyBlbnRyaWVzIGFyZSBzZWxlY3RlZCBmb3IgaW1wb3J0LlxuICAgIGlmICh0aGlzLnRvZ2dsUmVwb3J0LmVsZW1lbnQuZmluZCgndGJvZHkgaW5wdXQuY2ItaW1wb3J0JykuZmlsdGVyKCc6Y2hlY2tlZCcpLmxlbmd0aCA9PT0gMCkge1xuICAgICAgZmxhc2guZXJyb3IodCgndDJyLmVycm9yLm5vX2VudHJpZXNfc2VsZWN0ZWQnKSk7XG4gICAgICB0aGlzLmVuYWJsZSgpXG4gICAgICByZXR1cm5cbiAgICB9XG5cbiAgICBjb25zb2xlLmluZm8oJ1NlbmRpbmcgdGltZSBlbnRyaWVzIHRvIFJlZG1pbmUuJylcbiAgICB0aGlzLnRvZ2dsUmVwb3J0LmVsZW1lbnQuZmluZCgndGJvZHkgdHInKS5lYWNoKGZ1bmN0aW9uICh0aGlzOiBIVE1MRWxlbWVudCkge1xuICAgICAgY29uc3QgJHRyID0gJCh0aGlzKVxuXG4gICAgICAvLyBJZiB0aGUgaXRlbSBpcyBub3QgbWFya2VkIGZvciBpbXBvcnQsIGlnbm9yZSBpdC5cbiAgICAgIGlmICghJHRyLmZpbmQoJ2lucHV0LmNiLWltcG9ydCcpLnByb3AoJ2NoZWNrZWQnKSkge1xuICAgICAgICByZXR1cm5cbiAgICAgIH1cblxuICAgICAgY29uc3QgdGltZUVudHJ5ID0ge1xuICAgICAgICBzcGVudF9vbjogZmlsdGVyRm9ybVZhbHVlc1snZGF0ZSddIGFzIHN0cmluZyxcbiAgICAgICAgaXNzdWVfaWQ6IHBhcnNlSW50KCR0ci5maW5kKCdbZGF0YS1wcm9wZXJ0eT1cImlzc3VlX2lkXCJdJykudmFsKCkgYXMgc3RyaW5nKSxcbiAgICAgICAgY29tbWVudHM6ICR0ci5maW5kKCdbZGF0YS1wcm9wZXJ0eT1cImNvbW1lbnRzXCJdJykudmFsKCkgYXMgc3RyaW5nLFxuICAgICAgICBhY3Rpdml0eV9pZDogcGFyc2VJbnQoJHRyLmZpbmQoJ1tkYXRhLXByb3BlcnR5PVwiYWN0aXZpdHlfaWRcIl0nKS52YWwoKSBhcyBzdHJpbmcpLFxuICAgICAgICBob3VyczogJzAuMDAnXG4gICAgICB9XG5cbiAgICAgIC8vIENvbnZlcnQgdGltZSB0byBSZWRtaW5lLWZyaWVuZGx5IGZvcm1hdCwgaS5lLiBoaDptbS5cbiAgICAgIGNvbnN0IGR1ciA9IG5ldyBkYXRldGltZS5EdXJhdGlvbigpXG4gICAgICB0cnkge1xuICAgICAgICBkdXIuc2V0SEhNTSgkdHIuZmluZCgnW2RhdGEtcHJvcGVydHk9XCJob3Vyc1wiXScpLnZhbCgpIGFzIHN0cmluZylcbiAgICAgICAgdGltZUVudHJ5LmhvdXJzID0gZHVyLmFzRGVjaW1hbCgpXG4gICAgICB9IGNhdGNoIChlKSB7XG4gICAgICAgIGNvbnNvbGUud2FybignRW50cnkgaWdub3JlZDogSW52YWxpZCBkdXJhdGlvbi4nLCB0aW1lRW50cnkpXG4gICAgICAgIHJldHVyblxuICAgICAgfVxuXG4gICAgICAvLyBJZ25vcmUgZW50cmllcyB3aXRoIDAgZHVyYXRpb24uXG4gICAgICBpZiAoZHVyLnNlY29uZHMgPCAzMCkge1xuICAgICAgICBjb25zb2xlLndhcm4oJ0VudHJ5IGlnbm9yZWQ6IER1cmF0aW9uIGlzIGxlc3MgdGhhbiAzMCBzZWNvbmRzLicsIHRpbWVFbnRyeSk7XG4gICAgICAgIHJldHVyblxuICAgICAgfVxuXG4gICAgICB0aGF0LnJlZG1pbmVBUEkucG9zdFRpbWVFbnRyeSh7XG4gICAgICAgIHRpbWVfZW50cnk6IHRpbWVFbnRyeSxcbiAgICAgICAgdG9nZ2xfaWRzOiAkdHIuZGF0YSgndDJyLmVudHJ5JykuaWRzXG4gICAgICB9LCAoZXJyb3JzOiBzdHJpbmdbXSkgPT4ge1xuICAgICAgICAvLyBJZiBhbGwgcmVxdWVzdHMgaGF2ZSBiZWVuIHByb2Nlc3NlZC5cbiAgICAgICAgaWYgKHRoYXQucmVkbWluZUFQSS5yZXF1ZXN0UXVldWUubGVuZ3RoID09PSAwKSB7XG4gICAgICAgICAgdGhhdC5lbmFibGUoKVxuICAgICAgICAgIHRoYXQucmVkbWluZVJlcG9ydC51cGRhdGUoKVxuICAgICAgICB9XG5cbiAgICAgICAgaWYgKGVycm9ycy5sZW5ndGggIT09IDApIHtcbiAgICAgICAgICAkdHIuYWRkQ2xhc3MoJ3Qyci1lcnJvcicpXG4gICAgICAgICAgY29uc3Qgc3RhdHVzTGFiZWwgPSByZW5kZXJlcnMucmVuZGVySW1wb3J0U3RhdHVzTGFiZWwoJ0ZhaWxlZCcsIGVycm9ycy5qb2luKFwiXFxuXCIpLCAnZXJyb3InKVxuICAgICAgICAgICR0ci5maW5kKCd0ZC5zdGF0dXMnKS5odG1sKHN0YXR1c0xhYmVsKVxuXG4gICAgICAgICAgcmV0dXJuXG4gICAgICAgIH1cblxuICAgICAgICAkdHIuYWRkQ2xhc3MoJ3Qyci1zdWNjZXNzJylcbiAgICAgICAgJHRyLmZpbmQoJzppbnB1dCcpLmF0dHIoJ2Rpc2FibGVkJywgJ2Rpc2FibGVkJylcbiAgICAgICAgJHRyLmZpbmQoJ2lucHV0LmNiLWltcG9ydCcpLnJlbW92ZUF0dHIoJ2NoZWNrZWQnKVxuXG4gICAgICAgIGNvbnN0IHN0YXR1c0xhYmVsID0gcmVuZGVyZXJzLnJlbmRlckltcG9ydFN0YXR1c0xhYmVsKCdJbXBvcnRlZCcpXG4gICAgICAgICR0ci5maW5kKCd0ZC5zdGF0dXMnKS5odG1sKHN0YXR1c0xhYmVsKVxuICAgICAgfSlcbiAgICB9KVxuICB9XG5cbiAgLyoqXG4gICAqIERpc2FibGVzIGZvcm0gc3VibWlzc2lvbi5cbiAgICovXG4gIHB1YmxpYyBkaXNhYmxlKCkge1xuICAgIHRoaXMuaW1wb3J0QnV0dG9uLmF0dHIoJ2Rpc2FibGVkJywgJ2Rpc2FibGVkJylcbiAgfVxuXG4gIC8qKlxuICAgKiBFbmFibGVzIGZvcm0gc3VibWlzc2lvbi5cbiAgICovXG4gIHB1YmxpYyBlbmFibGUoKSB7XG4gICAgdGhpcy5pbXBvcnRCdXR0b24ucmVtb3ZlQXR0cignZGlzYWJsZWQnKVxuICB9XG59XG5cbi8qKlxuICogVGhlIGZpbHRlci9vcHRpb25zIGZvcm0uXG4gKi9cbmludGVyZmFjZSBGaWx0ZXJGb3JtVmFsdWVzIHtcbiAgZGF0ZT86IHN0cmluZyxcbiAgJ2RlZmF1bHQtYWN0aXZpdHktaWQnPzogbnVtYmVyLFxuICAndG9nZ2wtd29ya3NwYWNlLWlkJz86IG51bWJlcixcbiAgJ3JvdW5kaW5nLXZhbHVlJz86IG51bWJlcixcbiAgJ3JvdW5kaW5nLW1ldGhvZCc/OiBkYXRldGltZS5EdXJhdGlvblJvdW5kaW5nTWV0aG9kXG59XG5cbmNsYXNzIEZpbHRlckZvcm0ge1xuICByZWFkb25seSBlbGVtZW50OiBKUXVlcnk8SFRNTEVsZW1lbnQ+XG4gIHJlYWRvbmx5IGV2ZW50TWFuYWdlcjogdXRpbHMuRXZlbnRNYW5hZ2VyXG4gIHByaXZhdGUgbG9jYWxTdG9yYWdlOiBMb2NhbFN0b3JhZ2VcblxuICBwdWJsaWMgY29uc3RydWN0b3IoZWxlbWVudDogSFRNTEVsZW1lbnQsIGxvY2FsU3RvcmFnZTogTG9jYWxTdG9yYWdlKSB7XG4gICAgY29uc3QgdGhhdCA9IHRoaXNcbiAgICB0aGlzLmVsZW1lbnQgPSAkKGVsZW1lbnQpXG4gICAgdGhpcy5sb2NhbFN0b3JhZ2UgPSBsb2NhbFN0b3JhZ2VcbiAgICB0aGlzLmV2ZW50TWFuYWdlciA9IG5ldyB1dGlscy5FdmVudE1hbmFnZXIoKVxuXG4gICAgLy8gSW5pdGlhbGl6ZSBhcHBseSBmaWx0ZXJzIGJ1dHRvbi5cbiAgICB0aGlzLmVsZW1lbnQuZmluZCgnI2J0bi1hcHBseS1maWx0ZXJzJylcbiAgICAgIC5vbignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgIHJldHVybiB0aGF0Lm9uU3VibWl0KClcbiAgICAgIH0pXG5cbiAgICAvLyBJbml0aWFsaXplIHJlc2V0IGZpbHRlcnMgYnV0dG9uLlxuICAgIHRoaXMuZWxlbWVudC5maW5kKCcjYnRuLXJlc2V0LWZpbHRlcnMnKVxuICAgICAgLm9uKCdjbGljaycsKCkgPT4ge1xuICAgICAgICB0aGF0LnJlc2V0KClcbiAgICAgICAgcmV0dXJuIGZhbHNlXG4gICAgICB9KVxuXG4gICAgLy8gSGFuZGxlIGZpbHRlciBmb3JtIHN1Ym1pc3Npb24uXG4gICAgdGhpcy5lbGVtZW50Lm9uKCdzdWJtaXQnLChlKSA9PiB7XG4gICAgICBlLnByZXZlbnREZWZhdWx0KClcbiAgICAgIHJldHVybiB0aGF0Lm9uU3VibWl0KClcbiAgICB9KTtcbiAgfVxuXG4gIHB1YmxpYyBnZXREZWZhdWx0cygpOiBGaWx0ZXJGb3JtVmFsdWVzIHtcbiAgICBjb25zdCB2YWx1ZXM6IEZpbHRlckZvcm1WYWx1ZXMgPSB7fVxuXG4gICAgdmFsdWVzWydkYXRlJ10gPSAobmV3IGRhdGV0aW1lLkRhdGVUaW1lKS50b0hUTUxEYXRlU3RyaW5nKClcblxuICAgIGNvbnN0IHdvcmtzcGFjZUlkID0gdGhpcy5sb2NhbFN0b3JhZ2UuZ2V0KCd0b2dnbC13b3Jrc3BhY2UtaWQnKVxuICAgIGlmICh3b3Jrc3BhY2VJZCkge1xuICAgICAgdmFsdWVzWyd0b2dnbC13b3Jrc3BhY2UtaWQnXSA9IHBhcnNlSW50KHdvcmtzcGFjZUlkIGFzIHN0cmluZylcbiAgICB9XG5cbiAgICBjb25zdCBkZWZhdWx0QWN0aXZpdHlJZCA9IHRoaXMubG9jYWxTdG9yYWdlLmdldCgnZGVmYXVsdC1hY3Rpdml0eS1pZCcpXG4gICAgaWYgKGRlZmF1bHRBY3Rpdml0eUlkKSB7XG4gICAgICB2YWx1ZXNbJ2RlZmF1bHQtYWN0aXZpdHktaWQnXSA9IHBhcnNlSW50KGRlZmF1bHRBY3Rpdml0eUlkIGFzIHN0cmluZylcbiAgICB9XG5cbiAgICBjb25zdCByb3VuZGluZ1ZhbHVlID0gdGhpcy5sb2NhbFN0b3JhZ2UuZ2V0KCdyb3VuZGluZy12YWx1ZScpIGFzIHN0cmluZyB8fCAnMCdcbiAgICB2YWx1ZXNbJ3JvdW5kaW5nLXZhbHVlJ10gPSBwYXJzZUludChyb3VuZGluZ1ZhbHVlKVxuXG4gICAgY29uc3Qgcm91bmRpbmdNZXRob2QgPSB0aGlzLmxvY2FsU3RvcmFnZS5nZXQoJ3JvdW5kaW5nLW1ldGhvZCcpIGFzIGRhdGV0aW1lLkR1cmF0aW9uUm91bmRpbmdNZXRob2RcbiAgICBpZiAocm91bmRpbmdNZXRob2QpIHtcbiAgICAgIHZhbHVlc1sncm91bmRpbmctbWV0aG9kJ10gPSByb3VuZGluZ01ldGhvZCBhcyBkYXRldGltZS5EdXJhdGlvblJvdW5kaW5nTWV0aG9kXG4gICAgfVxuXG4gICAgcmV0dXJuIHZhbHVlc1xuICB9XG5cbiAgcHVibGljIGdldFZhbHVlcygpOiBGaWx0ZXJGb3JtVmFsdWVzIHtcbiAgICBjb25zdCB2YWx1ZXM6IEZpbHRlckZvcm1WYWx1ZXMgPSB7fVxuXG4gICAgY29uc3QgJGRlZmF1bHRBY3Rpdml0eUlkID0gJCgnc2VsZWN0I2RlZmF1bHQtYWN0aXZpdHktaWQnKVxuICAgIGNvbnN0IGRlZmF1bHRBY3Rpdml0eUlkID0gJGRlZmF1bHRBY3Rpdml0eUlkLnZhbCgpIHx8ICRkZWZhdWx0QWN0aXZpdHlJZC5kYXRhKCdzZWxlY3RlZCcpXG4gICAgaWYgKGRlZmF1bHRBY3Rpdml0eUlkKSB7XG4gICAgICB2YWx1ZXNbJ2RlZmF1bHQtYWN0aXZpdHktaWQnXSA9IHBhcnNlSW50KGRlZmF1bHRBY3Rpdml0eUlkIGFzIHN0cmluZylcbiAgICB9XG5cbiAgICBjb25zdCAkdG9nZ2xXb3Jrc3BhY2VJZCA9ICQoJ3NlbGVjdCN0b2dnbC13b3Jrc3BhY2UtaWQnKVxuICAgIGNvbnN0IHRvZ2dsV29ya3NwYWNlSWQgPSAkdG9nZ2xXb3Jrc3BhY2VJZC52YWwoKSB8fCAkdG9nZ2xXb3Jrc3BhY2VJZC5kYXRhKCdzZWxlY3RlZCcpXG4gICAgaWYgKHRvZ2dsV29ya3NwYWNlSWQpIHtcbiAgICAgIHZhbHVlc1sndG9nZ2wtd29ya3NwYWNlLWlkJ10gPSB0b2dnbFdvcmtzcGFjZUlkXG4gICAgfVxuXG4gICAgY29uc3Qgc1JvdW5kaW5nVmFsdWUgPSAkKCdpbnB1dCNyb3VuZGluZy12YWx1ZScpLnZhbCgpIGFzIHN0cmluZ1xuICAgIGNvbnN0IG5Sb3VuZGluZ1ZhbHVlID0gcGFyc2VJbnQoc1JvdW5kaW5nVmFsdWUpXG4gICAgaWYgKHNSb3VuZGluZ1ZhbHVlICYmICFpc05hTihuUm91bmRpbmdWYWx1ZSkpIHtcbiAgICAgIHZhbHVlc1sncm91bmRpbmctdmFsdWUnXSA9IHBhcnNlSW50KHNSb3VuZGluZ1ZhbHVlKVxuICAgIH1cblxuICAgIGNvbnN0IHJvdW5kaW5nTWV0aG9kID0gJCgnc2VsZWN0I3JvdW5kaW5nLW1ldGhvZCcpLnZhbCgpIGFzIGRhdGV0aW1lLkR1cmF0aW9uUm91bmRpbmdNZXRob2RcbiAgICBpZiAocm91bmRpbmdNZXRob2QpIHtcbiAgICAgIHZhbHVlc1sncm91bmRpbmctbWV0aG9kJ10gPSByb3VuZGluZ01ldGhvZCBhcyBkYXRldGltZS5EdXJhdGlvblJvdW5kaW5nTWV0aG9kXG4gICAgfVxuXG4gICAgY29uc3Qgc0RhdGU6IHN0cmluZyA9ICQoJyNkYXRlJykudmFsKCkgYXMgc3RyaW5nXG4gICAgdHJ5IHtcbiAgICAgIGRhdGV0aW1lLkRhdGVUaW1lLmZyb21TdHJpbmcoc0RhdGUpXG4gICAgICB2YWx1ZXNbJ2RhdGUnXSA9IHNEYXRlXG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgY29uc29sZS5lcnJvcihlKVxuICAgIH1cblxuICAgIHJldHVybiB2YWx1ZXNcbiAgfVxuXG4gIHB1YmxpYyBzZXRWYWx1ZXModmFsdWVzOiBGaWx0ZXJGb3JtVmFsdWVzKSB7XG4gICAgdGhpcy5lbGVtZW50XG4gICAgICAuZmluZCgnOmlucHV0JylcbiAgICAgIC5lYWNoKGZ1bmN0aW9uICgpIHtcbiAgICAgICAgY29uc3QgJGZpZWxkID0gJCh0aGlzKVxuICAgICAgICBjb25zdCBuYW1lID0gJGZpZWxkLmF0dHIoJ25hbWUnKSBhcyBzdHJpbmdcblxuICAgICAgICBpZiAoIW5hbWUpIHJldHVyblxuXG4gICAgICAgIHN3aXRjaCAobmFtZSkge1xuICAgICAgICAgIGNhc2UgJ2RhdGUnOlxuICAgICAgICAgICAgaWYgKCF2YWx1ZXNbJ2RhdGUnXSkgcmV0dXJuXG5cbiAgICAgICAgICAgICRmaWVsZC52YWwodmFsdWVzWydkYXRlJ10gYXMgc3RyaW5nKVxuICAgICAgICAgICAgYnJlYWtcblxuICAgICAgICAgIGNhc2UgJ2RlZmF1bHQtYWN0aXZpdHktaWQnOlxuICAgICAgICAgICAgaWYgKCF2YWx1ZXNbJ2RlZmF1bHQtYWN0aXZpdHktaWQnXSkgcmV0dXJuXG5cbiAgICAgICAgICAgICRmaWVsZFxuICAgICAgICAgICAgICAuZGF0YSgnc2VsZWN0ZWQnLCB2YWx1ZXNbJ2RlZmF1bHQtYWN0aXZpdHktaWQnXSBhcyBudW1iZXIpXG4gICAgICAgICAgICAgIC52YWwodmFsdWVzWydkZWZhdWx0LWFjdGl2aXR5LWlkJ10gYXMgbnVtYmVyKVxuICAgICAgICAgICAgYnJlYWtcblxuICAgICAgICAgIGNhc2UgJ3RvZ2dsLXdvcmtzcGFjZS1pZCc6XG4gICAgICAgICAgICBpZiAoIXZhbHVlc1sndG9nZ2wtd29ya3NwYWNlLWlkJ10pIHJldHVyblxuXG4gICAgICAgICAgICAkZmllbGRcbiAgICAgICAgICAgICAgLmRhdGEoJ3NlbGVjdGVkJywgdmFsdWVzWyd0b2dnbC13b3Jrc3BhY2UtaWQnXSBhcyBudW1iZXIpXG4gICAgICAgICAgICAgIC52YWwodmFsdWVzWyd0b2dnbC13b3Jrc3BhY2UtaWQnXSBhcyBudW1iZXIpXG4gICAgICAgICAgICBicmVha1xuXG4gICAgICAgICAgY2FzZSAncm91bmRpbmctbWV0aG9kJzpcbiAgICAgICAgICAgIGlmICghdmFsdWVzWydyb3VuZGluZy1tZXRob2QnXSkgcmV0dXJuXG5cbiAgICAgICAgICAgICRmaWVsZC52YWwodmFsdWVzWydyb3VuZGluZy1tZXRob2QnXSBhcyBzdHJpbmcpXG4gICAgICAgICAgICBicmVha1xuXG4gICAgICAgICAgY2FzZSAncm91bmRpbmctdmFsdWUnOlxuICAgICAgICAgICAgaWYgKCF2YWx1ZXNbJ3JvdW5kaW5nLXZhbHVlJ10pIHJldHVyblxuXG4gICAgICAgICAgICAkZmllbGQudmFsKHZhbHVlc1sncm91bmRpbmctdmFsdWUnXSBhcyBudW1iZXIpXG4gICAgICAgICAgICBicmVha1xuXG4gICAgICAgICAgZGVmYXVsdDpcbiAgICAgICAgICAgIHRocm93IG5ldyBFcnJvcihgVW5leHBlY3RlZCBmaWVsZDogJHtuYW1lfWApXG4gICAgICAgIH1cbiAgICAgIH0pXG4gIH1cblxuICBwdWJsaWMgcmVzZXQodmFsdWVzOiBGaWx0ZXJGb3JtVmFsdWVzID0ge30pIHtcbiAgICBjb25zdCBkZWZhdWx0cyA9IHRoaXMuZ2V0RGVmYXVsdHMoKVxuXG4gICAgaWYgKCF2YWx1ZXNbJ2RhdGUnXSkge1xuICAgICAgdmFsdWVzWydkYXRlJ10gPSBkZWZhdWx0c1snZGF0ZSddXG4gICAgfVxuXG4gICAgaWYgKCF2YWx1ZXNbJ2RlZmF1bHQtYWN0aXZpdHktaWQnXSkge1xuICAgICAgdmFsdWVzWydkZWZhdWx0LWFjdGl2aXR5LWlkJ10gPSBkZWZhdWx0c1snZGVmYXVsdC1hY3Rpdml0eS1pZCddXG4gICAgfVxuXG4gICAgaWYgKCF2YWx1ZXNbJ3RvZ2dsLXdvcmtzcGFjZS1pZCddKSB7XG4gICAgICB2YWx1ZXNbJ3RvZ2dsLXdvcmtzcGFjZS1pZCddID0gZGVmYXVsdHNbJ3RvZ2dsLXdvcmtzcGFjZS1pZCddXG4gICAgfVxuXG4gICAgaWYgKCF2YWx1ZXNbJ3JvdW5kaW5nLW1ldGhvZCddKSB7XG4gICAgICB2YWx1ZXNbJ3JvdW5kaW5nLW1ldGhvZCddID0gZGVmYXVsdHNbJ3JvdW5kaW5nLW1ldGhvZCddXG4gICAgfVxuXG4gICAgaWYgKCF2YWx1ZXNbJ3JvdW5kaW5nLXZhbHVlJ10pIHtcbiAgICAgIHZhbHVlc1sncm91bmRpbmctdmFsdWUnXSA9IGRlZmF1bHRzWydyb3VuZGluZy12YWx1ZSddXG4gICAgfVxuXG4gICAgdGhpcy5lbGVtZW50LmZpbmQoJzppbnB1dCcpLnZhbCgnJylcbiAgICB0aGlzLnNldFZhbHVlcyh2YWx1ZXMpXG4gICAgdGhpcy5vblN1Ym1pdCgpXG4gIH1cblxuICBwdWJsaWMgb25TdWJtaXQoKSB7XG4gICAgdGhpcy5ldmVudE1hbmFnZXIudHJpZ2dlcigncHJlU3VibWl0JylcbiAgICBjb25zdCB2YWx1ZXMgPSB0aGlzLmdldFZhbHVlcygpXG5cbiAgICBpZiAoIXZhbHVlc1snZGF0ZSddKSB7XG4gICAgICB0aGlzLmVsZW1lbnQuZmluZCgnI2RhdGUnKS50cmlnZ2VyKCdmb2N1cycpXG4gICAgICByZXR1cm4gZmFsc2VcbiAgICB9XG5cbiAgICAvLyBTdG9yZSBkYXRlIGFuZCB1cGRhdGUgVVJMIGhhc2guXG4gICAgY29uc3Qgb0RhdGUgPSBkYXRldGltZS5EYXRlVGltZS5mcm9tU3RyaW5nKHZhbHVlc1snZGF0ZSddKVxuICAgIGlmICghb0RhdGUpIHtcbiAgICAgIGZsYXNoLmVycm9yKHQoJ3Qyci5lcnJvci5kYXRlX2ludmFsaWQnKSlcbiAgICAgIHRoaXMuZWxlbWVudC5maW5kKCcjZGF0ZScpLnRyaWdnZXIoJ2ZvY3VzJylcbiAgICAgIHJldHVybiBmYWxzZVxuICAgIH1cblxuICAgIHRoaXMubG9jYWxTdG9yYWdlLnNldCgnZGVmYXVsdC1hY3Rpdml0eS1pZCcsIHZhbHVlc1snZGVmYXVsdC1hY3Rpdml0eS1pZCddKVxuICAgIHRoaXMubG9jYWxTdG9yYWdlLnNldCgndG9nZ2wtd29ya3NwYWNlLWlkJywgdmFsdWVzWyd0b2dnbC13b3Jrc3BhY2UtaWQnXSlcbiAgICB0aGlzLmxvY2FsU3RvcmFnZS5zZXQoJ3JvdW5kaW5nLXZhbHVlJywgdmFsdWVzWydyb3VuZGluZy12YWx1ZSddKVxuICAgIHRoaXMubG9jYWxTdG9yYWdlLnNldCgncm91bmRpbmctbWV0aG9kJywgdmFsdWVzWydyb3VuZGluZy1tZXRob2QnXSlcblxuICAgIGNvbnNvbGUuaW5mbygnRmlsdGVyIHVwZGF0ZWQnLCB2YWx1ZXMpO1xuXG4gICAgd2luZG93LmxvY2F0aW9uLmhhc2ggPSBvRGF0ZS50b0hUTUxEYXRlU3RyaW5nKClcbiAgICAkKCdoMiAuZGF0ZScpLmh0bWwoJygnICsgb0RhdGUuZGF0ZS50b0xvY2FsZURhdGVTdHJpbmcoKSArICcpJylcblxuICAgIHRoaXMuZXZlbnRNYW5hZ2VyLnRyaWdnZXIoJ3Bvc3RTdWJtaXQnKVxuXG4gICAgcmV0dXJuIGZhbHNlXG4gIH1cbn1cblxuLyoqXG4gKiBUaGUgUmVkbWluZSByZXBvcnQgdGFibGUuXG4gKi9cbmNsYXNzIFJlZG1pbmVSZXBvcnQge1xuICByZWFkb25seSBlbGVtZW50OiBKUXVlcnk8SFRNTEVsZW1lbnQ+XG4gIHJlYWRvbmx5IGxhc3RJbXBvcnRlZDogSlF1ZXJ5PEhUTUxFbGVtZW50PlxuICBzdGF0aWMgX2luc3RhbmNlOiBSZWRtaW5lUmVwb3J0IHwgbnVsbFxuICBwcml2YXRlIGZpbHRlckZvcm06IEZpbHRlckZvcm1cbiAgcHJpdmF0ZSByZWRtaW5lQVBJOiBSZWRtaW5lQVBJU2VydmljZVxuXG4gIHB1YmxpYyBjb25zdHJ1Y3RvcihlbGVtZW50OiBIVE1MRWxlbWVudCwgZmlsdGVyRm9ybTogRmlsdGVyRm9ybSwgcmVkbWluZUFQSTogUmVkbWluZUFQSVNlcnZpY2UpIHtcbiAgICBjb25zdCB0aGF0ID0gdGhpc1xuICAgIHRoaXMuZWxlbWVudCA9ICQoZWxlbWVudClcbiAgICB0aGlzLmxhc3RJbXBvcnRlZCA9ICQoJyNsYXN0LWltcG9ydGVkJylcbiAgICB0aGlzLmZpbHRlckZvcm0gPSBmaWx0ZXJGb3JtXG4gICAgdGhpcy5yZWRtaW5lQVBJID0gcmVkbWluZUFQSVxuXG4gICAgdGhpcy5maWx0ZXJGb3JtLmV2ZW50TWFuYWdlci5vbigncG9zdFN1Ym1pdCcsIGZ1bmN0aW9uKCkge1xuICAgICAgdGhhdC51cGRhdGUoKVxuICAgIH0pXG4gIH1cblxuICBwdWJsaWMgdXBkYXRlKCkge1xuICAgIGNvbnN0IHRoYXQgPSB0aGlzXG5cbiAgICB0aGlzLnNob3dMb2FkZXIoKVxuICAgIHRoaXMubWFrZUVtcHR5KClcblxuICAgIGNvbnN0IHNEYXRlOiBzdHJpbmcgPSB0aGlzLmZpbHRlckZvcm0uZ2V0VmFsdWVzKClbJ2RhdGUnXSBhcyBzdHJpbmdcbiAgICBjb25zdCBvRGF0ZSA9IGRhdGV0aW1lLkRhdGVUaW1lLmZyb21TdHJpbmcoc0RhdGUpXG5cbiAgICB0aGlzLnVwZGF0ZUxpbmsob0RhdGUpXG4gICAgdGhpcy51cGRhdGVMYXN0SW1wb3J0RGF0ZSgpXG5cbiAgICBjb25zdCBxdWVyeSA9IHsgZnJvbTogb0RhdGUsIHRpbGw6IG9EYXRlIH1cbiAgICB0aGlzLnJlZG1pbmVBUEkuZ2V0VGltZUVudHJpZXMocXVlcnksIChlbnRyaWVzOiBtb2RlbHMuVGltZUVudHJ5W10gfCBudWxsKSA9PiB7XG4gICAgICBpZiAoZW50cmllcyA9PT0gbnVsbCkge1xuICAgICAgICBlbnRyaWVzID0gW11cbiAgICAgIH1cblxuICAgICAgaWYgKGVudHJpZXMubGVuZ3RoID09PSAwKSB7XG4gICAgICAgIHRoYXQuc2hvd0VtcHR5TWVzc2FnZSgpXG4gICAgICB9XG5cbiAgICAgIGZvciAoY29uc3QgdGltZV9lbnRyeSBvZiBlbnRyaWVzKSB7XG4gICAgICAgIGNvbnN0IG1hcmt1cCA9IHJlbmRlcmVycy5yZW5kZXJSZWRtaW5lUm93KHRpbWVfZW50cnkpXG4gICAgICAgIHRoYXQuZWxlbWVudC5maW5kKCd0Ym9keScpLmFwcGVuZChtYXJrdXApXG4gICAgICB9XG5cbiAgICAgIHRoYXQudXBkYXRlVG90YWwoKVxuICAgICAgdGhhdC5oaWRlTG9hZGVyKClcbiAgICB9KTtcbiAgfVxuXG4gIC8qKlxuICAgKiBVcGRhdGVzIHRoZSBsaW5rIHRvIHRoZSBSZWRtaW5lIHJlcG9ydCBwYWdlLlxuICAgKlxuICAgKiBAcGFyYW0gZGF0ZVxuICAgKiAgIFJlcG9ydCBkYXRlLlxuICAgKi9cbiAgcHJpdmF0ZSB1cGRhdGVMaW5rKGRhdGU6IGRhdGV0aW1lLkRhdGVUaW1lKSB7XG4gICAgY29uc3QgdXJsID0gYC90aW1lX2VudHJpZXM/dXRmOD1cdTI3MTMmc2V0X2ZpbHRlcj0xJnNvcnQ9c3BlbnRfb246ZGVzYyZmW109c3BlbnRfb24mb3Bbc3BlbnRfb25dPSUzRCZ2W3NwZW50X29uXVtdPVske2RhdGUudG9IVE1MRGF0ZVN0cmluZygpfV0mZltdPXVzZXJfaWQmb3BbdXNlcl9pZF09JTNEJnZbdXNlcl9pZF1bXT1tZSZjW109cHJvamVjdCZjW109c3BlbnRfb24mY1tdPXVzZXImY1tdPWFjdGl2aXR5JmNbXT1pc3N1ZSZjW109Y29tbWVudHMmY1tdPWhvdXJzJmdyb3VwX2J5PXNwZW50X29uJnRbXT1ob3VycyZ0W109YFxuICAgICQoJyNyZWRtaW5lLXJlcG9ydC1saW5rJykuYXR0cignaHJlZicsIHVybClcbiAgfVxuXG4gIHB1YmxpYyB1cGRhdGVUb3RhbCgpIHtcbiAgICBjb25zdCB0b3RhbCA9IG5ldyBkYXRldGltZS5EdXJhdGlvbigpXG5cbiAgICAvLyBJdGVyYXRlIG92ZXIgYWxsIHJvd3MgYW5kIGFkZCB0aGUgaG91cnMuXG4gICAgdGhpcy5lbGVtZW50LmZpbmQoJ3Rib2R5IHRyIC5ob3VycycpXG4gICAgICAuZWFjaChmdW5jdGlvbiAoKSB7XG4gICAgICAgIGNvbnN0IGhvdXJzID0gJCh0aGlzKS50ZXh0KCkudHJpbSgpO1xuICAgICAgICBpZiAoaG91cnMubGVuZ3RoID4gMCkge1xuICAgICAgICAgIHRvdGFsLmFkZChuZXcgZGF0ZXRpbWUuRHVyYXRpb24oaG91cnMpKTtcbiAgICAgICAgfVxuICAgICAgfSlcblxuICAgIHRoaXMuZWxlbWVudC5maW5kKCdbZGF0YS1wcm9wZXJ0eT1cInRvdGFsLWhvdXJzXCJdJykuaHRtbCh0b3RhbC5hc0hITU0oKSk7XG4gIH1cblxuICAvKipcbiAgICogVXBkYXRlcyB0aGUgZGF0ZSBvZiB0aGUgbGF0ZXN0IHRpbWUgZW50cnkgb24gUmVkbWluZS5cbiAgICovXG4gIHB1YmxpYyB1cGRhdGVMYXN0SW1wb3J0RGF0ZSgpIHtcbiAgICBjb25zdCB0aGF0ID0gdGhpc1xuXG4gICAgdGhpcy5sYXN0SW1wb3J0ZWRcbiAgICAgIC5odG1sKCcmbmJzcDsnKVxuICAgICAgLmFkZENsYXNzKCd0MnItbG9hZGluZycpXG5cbiAgICB0aGlzLnJlZG1pbmVBUEkuZ2V0TGFzdEltcG9ydERhdGUoKGxhc3RJbXBvcnREYXRlOiBkYXRldGltZS5EYXRlVGltZSB8IG51bGwpID0+IHtcbiAgICAgIGNvbnN0IHNEYXRlID0gbGFzdEltcG9ydERhdGUgPyBsYXN0SW1wb3J0RGF0ZS5kYXRlLnRvTG9jYWxlRGF0ZVN0cmluZygpIDogJ1Vua25vd24nXG4gICAgICB0aGF0Lmxhc3RJbXBvcnRlZC50ZXh0KHNEYXRlKS5yZW1vdmVDbGFzcygndDJyLWxvYWRpbmcnKVxuICAgIH0pXG4gIH1cblxuICBwdWJsaWMgc2hvd0VtcHR5TWVzc2FnZSgpIHtcbiAgICBjb25zdCBjb2xzcGFuID0gdGhpcy5lbGVtZW50LmZpbmQoJ3RoZWFkIHRyOmZpcnN0IHRoJykubGVuZ3RoXG4gICAgY29uc3QgbWVzc2FnZSA9IHQoJ3Qyci5lcnJvci5saXN0X2VtcHR5JylcbiAgICBjb25zdCBtYXJrdXAgPSBgPHRyPjx0ZCBjb2xzcGFuPVwiJHtjb2xzcGFufVwiPiR7bWVzc2FnZX08L3RkPjwvdHI+YFxuICAgIHRoaXMuZWxlbWVudC5maW5kKCd0Ym9keScpLmh0bWwobWFya3VwKTtcbiAgfVxuXG4gIHByaXZhdGUgbWFrZUVtcHR5KCkge1xuICAgIHRoaXMuZWxlbWVudC5maW5kKCd0Ym9keScpLmh0bWwoJycpXG4gIH1cblxuICBwdWJsaWMgc2hvd0xvYWRlcigpIHtcbiAgICB0aGlzLmVsZW1lbnQuYWRkQ2xhc3MoJ3Qyci1sb2FkaW5nJylcbiAgfVxuXG4gIHB1YmxpYyBoaWRlTG9hZGVyKCkge1xuICAgIHRoaXMuZWxlbWVudC5yZW1vdmVDbGFzcygndDJyLWxvYWRpbmcnKVxuICB9XG59XG5cbmNsYXNzIFRvZ2dsUmVwb3J0IHtcbiAgcmVhZG9ubHkgZWxlbWVudDogSlF1ZXJ5PEhUTUxFbGVtZW50PlxuICByZWFkb25seSBjaGVja0FsbDogSlF1ZXJ5PEhUTUxFbGVtZW50PlxuICBwcml2YXRlIGZpbHRlckZvcm06IEZpbHRlckZvcm1cbiAgcHJpdmF0ZSByZWRtaW5lQVBJOiBSZWRtaW5lQVBJU2VydmljZVxuXG4gIHB1YmxpYyBjb25zdHJ1Y3RvcihlbGVtZW50OiBIVE1MRWxlbWVudCwgZmlsdGVyRm9ybTogRmlsdGVyRm9ybSwgcmVkbWluZUFQSTogUmVkbWluZUFQSVNlcnZpY2UpIHtcbiAgICBjb25zdCB0aGF0ID0gdGhpc1xuICAgIHRoaXMuZWxlbWVudCA9ICQoZWxlbWVudClcbiAgICB0aGlzLmNoZWNrQWxsID0gdGhpcy5lbGVtZW50LmZpbmQoJ2lucHV0LmNoZWNrLWFsbCcpXG4gICAgdGhpcy5maWx0ZXJGb3JtID0gZmlsdGVyRm9ybVxuICAgIHRoaXMucmVkbWluZUFQSSA9IHJlZG1pbmVBUElcblxuICAgIHRoaXMuZmlsdGVyRm9ybS5ldmVudE1hbmFnZXIub24oJ3Bvc3RTdWJtaXQnLCBmdW5jdGlvbigpIHtcbiAgICAgIHRoYXQudXBkYXRlKClcbiAgICB9KVxuXG4gICAgdGhpcy5jaGVja0FsbFxuICAgICAgLm9uKCdjaGFuZ2UnLCgpID0+IHtcbiAgICAgICAgY29uc3QgY2hlY2tlZCA9ICQodGhhdC5jaGVja0FsbCkucHJvcCgnY2hlY2tlZCcpXG4gICAgICAgIHRoYXQuZWxlbWVudC5maW5kKCd0Ym9keSBpbnB1dC5jYi1pbXBvcnQ6ZW5hYmxlZCcpXG4gICAgICAgICAgLnByb3AoJ2NoZWNrZWQnLCBjaGVja2VkKVxuICAgICAgICAgIC50cmlnZ2VyKCdjaGFuZ2UnKVxuICAgICAgfSlcbiAgfVxuXG4gIHB1YmxpYyB1cGRhdGUoKSB7XG4gICAgY29uc3QgdGhhdCA9IHRoaXNcbiAgICBjb25zdCBmaWx0ZXJGb3JtVmFsdWVzID0gdGhpcy5maWx0ZXJGb3JtLmdldFZhbHVlcygpXG5cbiAgICB0aGlzLnNob3dMb2FkZXIoKVxuICAgIHRoaXMubWFrZUVtcHR5KClcblxuICAgIC8vIERldGVybWluZSByZXBvcnQgZGF0ZS5cbiAgICBjb25zdCBzRGF0ZSA9IGZpbHRlckZvcm1WYWx1ZXNbJ2RhdGUnXSBhcyBzdHJpbmdcbiAgICBjb25zdCBvRGF0ZSA9IGRhdGV0aW1lLkRhdGVUaW1lLmZyb21TdHJpbmcoc0RhdGUpXG4gICAgY29uc3Qgd29ya3NwYWNlSWQgPSBmaWx0ZXJGb3JtVmFsdWVzWyd0b2dnbC13b3Jrc3BhY2UtaWQnXSBhcyBudW1iZXIgfCBudWxsXG5cbiAgICB0aGlzLnVwZGF0ZUxpbmsob0RhdGUsIHdvcmtzcGFjZUlkKVxuXG4gICAgLy8gVW5jaGVjayB0aGUgXCJjaGVjayBhbGxcIiBjaGVja2JveC5cbiAgICB0aGlzLmNoZWNrQWxsXG4gICAgICAucHJvcCgnY2hlY2tlZCcsIGZhbHNlKVxuICAgICAgLmF0dHIoJ2Rpc2FibGVkJywgJ2Rpc2FibGVkJylcblxuICAgIC8vIEZldGNoIHRpbWUgZW50cmllcyBmcm9tIFRvZ2dsLlxuICAgIGNvbnN0IHF1ZXJ5ID0ge1xuICAgICAgZnJvbTogZGF0ZXRpbWUuRGF0ZVRpbWUuZnJvbVN0cmluZyhzRGF0ZSArICcgMDA6MDA6MDAnKSxcbiAgICAgIHRpbGw6IGRhdGV0aW1lLkRhdGVUaW1lLmZyb21TdHJpbmcoc0RhdGUgKyAnIDIzOjU5OjU5JyksXG4gICAgICB3b3Jrc3BhY2VJZDogd29ya3NwYWNlSWRcbiAgICB9XG4gICAgdGhpcy5yZWRtaW5lQVBJLmdldFRvZ2dsVGltZUVudHJpZXMocXVlcnksIChlbnRyaWVzOiBtb2RlbHMuS2V5ZWRUb2dnbFRpbWVFbnRyeUNvbGxlY3Rpb24pID0+IHtcbiAgICAgIGxldCBwZW5kaW5nRW50cmllc0V4aXN0ID0gZmFsc2VcblxuICAgICAgLy8gUHJlcGFyZSByb3VuZGluZyBydWxlcy5cbiAgICAgIGNvbnN0IHJvdW5kaW5nVmFsdWUgPSBmaWx0ZXJGb3JtVmFsdWVzWydyb3VuZGluZy12YWx1ZSddIGFzIG51bWJlclxuICAgICAgY29uc3Qgcm91bmRpbmdNZXRob2QgPSBmaWx0ZXJGb3JtVmFsdWVzWydyb3VuZGluZy1tZXRob2QnXSBhcyBkYXRldGltZS5EdXJhdGlvblJvdW5kaW5nTWV0aG9kXG5cbiAgICAgIC8vIFRPRE86IFVzZSBlbnRyaWVzLm1hcCgpIGluc3RlYWQ/XG4gICAgICBmb3IgKGNvbnN0IGtleSBpbiBlbnRyaWVzKSB7XG4gICAgICAgIGNvbnN0IGVudHJ5ID0gZW50cmllc1trZXldXG5cbiAgICAgICAgZW50cnkuZHVyYXRpb24gPSBuZXcgZGF0ZXRpbWUuRHVyYXRpb24oTWF0aC5tYXgoMCwgZW50cnkuZHVyYXRpb24gYXMgbnVtYmVyKSlcbiAgICAgICAgZW50cnkucm91bmRlZER1cmF0aW9uID0gbmV3IGRhdGV0aW1lLkR1cmF0aW9uKGVudHJ5LmR1cmF0aW9uLnNlY29uZHMpXG5cbiAgICAgICAgLy8gUHJlcGFyZSByb3VuZGVkIGR1cmF0aW9uIGFzIHBlciByb3VuZGluZyBydWxlcy5cbiAgICAgICAgaWYgKHJvdW5kaW5nTWV0aG9kICYmIHJvdW5kaW5nVmFsdWUgPiAwKSB7XG4gICAgICAgICAgZW50cnkucm91bmRlZER1cmF0aW9uLnJvdW5kVG8ocm91bmRpbmdWYWx1ZSwgcm91bmRpbmdNZXRob2QpXG4gICAgICAgIH1cbiAgICAgICAgZWxzZSB7XG4gICAgICAgICAgZW50cnkucm91bmRlZER1cmF0aW9uLnJvdW5kVG8oMSwgZGF0ZXRpbWUuRHVyYXRpb25Sb3VuZGluZ01ldGhvZC5SZWd1bGFyKVxuICAgICAgICB9XG5cbiAgICAgICAgZW50cmllc1trZXldID0gZW50cnlcbiAgICAgIH1cblxuICAgICAgaWYgKE9iamVjdC5rZXlzKGVudHJpZXMpLmxlbmd0aCA9PT0gMCkge1xuICAgICAgICB0aGlzLnNob3dFbXB0eU1lc3NhZ2UoKVxuICAgICAgfVxuXG4gICAgICAvLyBEaXNwbGF5IGVudHJpZXMgdGhhdCBhcmUgcnVubmluZyBhdCB0aGUgbW9tZW50LlxuICAgICAgZm9yIChjb25zdCBrZXkgaW4gZW50cmllcykge1xuICAgICAgICBjb25zdCBlbnRyeSA9IGVudHJpZXNba2V5XTtcbiAgICAgICAgaWYgKGVudHJ5LnN0YXR1cyA9PT0gJ3J1bm5pbmcnKSB7XG4gICAgICAgICAgY29uc3QgJHRyID0gcmVuZGVyZXJzLnJlbmRlclRvZ2dsUm93KGVudHJ5KTtcbiAgICAgICAgICB0aGF0LmVsZW1lbnQuZmluZCgndGJvZHknKS5hcHBlbmQoJHRyKTtcbiAgICAgICAgICBkZWxldGUgZW50cmllc1trZXldO1xuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIGNvbnN0IHNEZWZhdWx0QWN0aXZpdHlJZCA9IGZpbHRlckZvcm1WYWx1ZXNbJ2RlZmF1bHQtYWN0aXZpdHktaWQnXVxuICAgICAgICA/IGZpbHRlckZvcm1WYWx1ZXNbJ2RlZmF1bHQtYWN0aXZpdHktaWQnXS50b1N0cmluZygpIDogJydcblxuICAgICAgLy8gRGlzcGxheSBlbnRyaWVzIGVsaWdpYmxlIGZvciBpbXBvcnQuXG4gICAgICBmb3IgKGNvbnN0IGtleSBpbiBlbnRyaWVzKSB7XG4gICAgICAgIGNvbnN0IGVudHJ5ID0gZW50cmllc1trZXldO1xuICAgICAgICBpZiAoZW50cnkuc3RhdHVzID09PSAncGVuZGluZycgJiYgZW50cnkuZXJyb3JzLmxlbmd0aCA9PT0gMCkge1xuICAgICAgICAgIGNvbnN0ICR0ciA9IHJlbmRlcmVycy5yZW5kZXJUb2dnbFJvdyhlbnRyeSk7XG4gICAgICAgICAgdGhhdC5lbGVtZW50LmZpbmQoJ3Rib2R5JykuYXBwZW5kKCR0cik7XG4gICAgICAgICAgcGVuZGluZ0VudHJpZXNFeGlzdCA9IHRydWVcblxuICAgICAgICAgICR0ci5maW5kKCdpbnB1dFtkYXRhLXByb3BlcnR5PWhvdXJzXScpXG4gICAgICAgICAgICAub24oJ2lucHV0IGNoYW5nZScsICgpID0+IHtcbiAgICAgICAgICAgICAgdGhhdC51cGRhdGVUb3RhbCgpXG4gICAgICAgICAgICB9KVxuXG4gICAgICAgICAgJHRyLmZpbmQoJ3NlbGVjdFtkYXRhLXByb3BlcnR5PWFjdGl2aXR5X2lkXScpXG4gICAgICAgICAgICAuYXR0cignZGF0YS1zZWxlY3RlZCcsIHNEZWZhdWx0QWN0aXZpdHlJZClcblxuICAgICAgICAgICR0ci5maW5kKCcuY2ItaW1wb3J0JylcbiAgICAgICAgICAgIC5vbignY2hhbmdlJywgKCkgPT4ge1xuICAgICAgICAgICAgICB0aGF0LnVwZGF0ZVRvdGFsKClcbiAgICAgICAgICAgIH0pXG4gICAgICAgIH1cbiAgICAgIH1cblxuICAgICAgLy8gRGlzcGxheSBlbnRyaWVzIG5vdCBlbGlnaWJsZSBmb3IgaW1wb3J0LlxuICAgICAgZm9yIChjb25zdCBrZXkgaW4gZW50cmllcykge1xuICAgICAgICBjb25zdCBlbnRyeSA9IGVudHJpZXNba2V5XTtcbiAgICAgICAgaWYgKGVudHJ5LnN0YXR1cyA9PT0gJ3BlbmRpbmcnICYmIGVudHJ5LmVycm9ycy5sZW5ndGggPiAwKSB7XG4gICAgICAgICAgY29uc3QgJHRyID0gcmVuZGVyZXJzLnJlbmRlclRvZ2dsUm93KGVudHJ5KTtcbiAgICAgICAgICB0aGF0LmVsZW1lbnQuZmluZCgndGJvZHknKS5hcHBlbmQoJHRyKTtcbiAgICAgICAgfVxuICAgICAgfVxuXG4gICAgICAvLyBEaXNwbGF5IGVudHJpZXMgd2hpY2ggYXJlIGFscmVhZHkgaW1wb3J0LlxuICAgICAgZm9yIChjb25zdCBrZXkgaW4gZW50cmllcykge1xuICAgICAgICBjb25zdCBlbnRyeSA9IGVudHJpZXNba2V5XTtcbiAgICAgICAgaWYgKGVudHJ5LnN0YXR1cyA9PT0gJ2ltcG9ydGVkJykge1xuICAgICAgICAgIGNvbnN0ICR0ciA9IHJlbmRlcmVycy5yZW5kZXJUb2dnbFJvdyhlbnRyeSk7XG4gICAgICAgICAgdGhhdC5lbGVtZW50LmZpbmQoJ3Rib2R5JykuYXBwZW5kKCR0cik7XG4gICAgICAgIH1cbiAgICAgIH1cblxuICAgICAgdGhhdC51cGRhdGVUb3RhbCgpXG4gICAgICB3aWRnZXQuaW5pdGlhbGl6ZSh0aGF0LmVsZW1lbnRbMF0pXG4gICAgICB0aGF0LmhpZGVMb2FkZXIoKVxuXG4gICAgICBpZiAoIXBlbmRpbmdFbnRyaWVzRXhpc3QpIHtcbiAgICAgICAgcmV0dXJuXG4gICAgICB9XG5cbiAgICAgIHRoYXQuY2hlY2tBbGwucmVtb3ZlQXR0cignZGlzYWJsZWQnKVxuXG4gICAgICAvLyBJZiB0aGUgdXBkYXRlIHdhcyB0cmlnZ2VyZWQgZnJvbSB0aGUgZmlsdGVyIGZvcm0sIHRoZW4gZm9jdXMgdGhlXG4gICAgICAvLyBcImNoZWNrLWFsbFwiIGJ1dHRvbiB0byBhbGxvdyBlYXNpZXIga2V5Ym9hcmQgbmF2aWdhdGlvbi5cbiAgICAgIGlmICh0aGF0LmZpbHRlckZvcm0uZWxlbWVudC5oYXMoJzpmb2N1cycpLmxlbmd0aCA+IDApIHtcbiAgICAgICAgdGhhdC5jaGVja0FsbC50cmlnZ2VyKCdmb2N1cycpXG4gICAgICB9XG4gICAgfSlcbiAgfVxuXG4gIC8qKlxuICAgKiBVcGRhdGVzIHRoZSBsaW5rIHRvIHRoZSBUb2dnbCByZXBvcnQgcGFnZS5cbiAgICpcbiAgICogQHBhcmFtIGRhdGVcbiAgICogICBSZXBvcnQgZGF0ZS5cbiAgICogQHBhcmFtIHdvcmtzcGFjZUlkXG4gICAqICAgVG9nZ2wgd29ya3NwYWNlIElELlxuICAgKi9cbiAgcHJpdmF0ZSB1cGRhdGVMaW5rKGRhdGU6IGRhdGV0aW1lLkRhdGVUaW1lLCB3b3Jrc3BhY2VJZDogbnVtYmVyIHwgbnVsbCkge1xuICAgIHdvcmtzcGFjZUlkID0gd29ya3NwYWNlSWQgfHwgMFxuICAgIGNvbnN0IHVybCA9IGBodHRwczovL3RyYWNrLnRvZ2dsLmNvbS9yZXBvcnRzL3N1bW1hcnkvJHt3b3Jrc3BhY2VJZH0vZnJvbS8ke2RhdGUudG9IVE1MRGF0ZVN0cmluZygpfS90by8ke2RhdGUudG9IVE1MRGF0ZVN0cmluZygpfWBcbiAgICAkKCcjdG9nZ2wtcmVwb3J0LWxpbmsnKS5hdHRyKCdocmVmJywgdXJsKVxuICB9XG5cbiAgLyoqXG4gICAqIFVwZGF0ZXMgdGhlIHRvdGFsIGluIHRoZSBSZWRtaW5lIHJlcG9ydCBmb290ZXIuXG4gICAqL1xuICBwcml2YXRlIHVwZGF0ZVRvdGFsKCkge1xuICAgIGNvbnN0IHRvdGFsID0gbmV3IGRhdGV0aW1lLkR1cmF0aW9uKClcblxuICAgIC8vIEl0ZXJhdGUgb3ZlciBhbGwgcm93cyBhbmQgYWRkIHRoZSBob3Vycy5cbiAgICB0aGlzLmVsZW1lbnQuZmluZCgndGJvZHkgdHInKS5lYWNoKGZ1bmN0aW9uICgpIHtcbiAgICAgIGNvbnN0ICR0ciA9ICQodGhpcylcbiAgICAgIGNvbnN0IGR1ciA9IG5ldyBkYXRldGltZS5EdXJhdGlvbigpXG5cbiAgICAgIC8vIElnbm9yZSBlcnJvbmVvdXMgcm93cy5cbiAgICAgIGlmICgkdHIuaGFzQ2xhc3MoJ3Qyci1lcnJvcicpKSB7XG4gICAgICAgIHJldHVyblxuICAgICAgfVxuXG4gICAgICAvLyBJZ25vcmUgdW5jaGVja2VkIHJvd3MuXG4gICAgICBpZiAoISR0ci5maW5kKCcuY2ItaW1wb3J0JykuaXMoJzpjaGVja2VkJykpIHtcbiAgICAgICAgcmV0dXJuXG4gICAgICB9XG5cbiAgICAgIC8vIFBhcnNlIHRoZSBpbnB1dCBhcyB0aW1lIGFuZCBhZGQgaXQgdG8gdGhlIHRvdGFsLlxuICAgICAgY29uc3QgaG91cnMgPSAkdHIuZmluZCgnW2RhdGEtcHJvcGVydHk9XCJob3Vyc1wiXScpLnZhbCgpIGFzIHN0cmluZ1xuICAgICAgdHJ5IHtcbiAgICAgICAgLy8gQXNzdW1lIHRpbWUgdG8gYmUgaG91cnMgYW5kIG1pbnV0ZXMuXG4gICAgICAgIGR1ci5zZXRISE1NKGhvdXJzKTtcbiAgICAgICAgdG90YWwuYWRkKGR1cik7XG4gICAgICB9IGNhdGNoKGUpIHtcbiAgICAgICAgY29uc29sZS5lcnJvcihlKTtcbiAgICAgIH1cbiAgICB9KVxuXG4gICAgdGhpcy5lbGVtZW50LmZpbmQoJ1tkYXRhLXByb3BlcnR5PVwidG90YWwtaG91cnNcIl0nKS5odG1sKHRvdGFsLmFzSEhNTSgpKVxuICB9XG5cbiAgcHVibGljIHNob3dFbXB0eU1lc3NhZ2UoKSB7XG4gICAgY29uc3QgY29sc3BhbiA9IHRoaXMuZWxlbWVudC5maW5kKCd0aGVhZCB0cjpmaXJzdCB0aCcpLmxlbmd0aFxuICAgIGNvbnN0IG1lc3NhZ2UgPSB0KCd0MnIuZXJyb3IubGlzdF9lbXB0eScpXG4gICAgY29uc3QgbWFya3VwID0gYDx0cj48dGQgY29sc3Bhbj1cIiR7Y29sc3Bhbn1cIj4ke21lc3NhZ2V9PC90ZD48L3RyPmBcbiAgICB0aGlzLmVsZW1lbnQuZmluZCgndGJvZHknKS5odG1sKG1hcmt1cCk7XG4gIH1cblxuICBwcml2YXRlIG1ha2VFbXB0eSgpIHtcbiAgICB0aGlzLmVsZW1lbnQuZmluZCgndGJvZHknKS5odG1sKCcnKVxuICB9XG5cbiAgcHVibGljIHNob3dMb2FkZXIoKSB7XG4gICAgdGhpcy5lbGVtZW50LmFkZENsYXNzKCd0MnItbG9hZGluZycpXG4gIH1cblxuICBwdWJsaWMgaGlkZUxvYWRlcigpIHtcbiAgICB0aGlzLmVsZW1lbnQucmVtb3ZlQ2xhc3MoJ3Qyci1sb2FkaW5nJylcbiAgfVxufVxuXG5jbGFzcyBBcHBsaWNhdGlvbiB7XG5cbiAgLyoqXG4gICAqIEJyb3dzZXIgc3RvcmFnZS5cbiAgICovXG4gIHJlYWRvbmx5IGxvY2FsU3RvcmFnZTogTG9jYWxTdG9yYWdlXG5cbiAgcmVhZG9ubHkgcmVkbWluZUFQSTogUmVkbWluZUFQSVNlcnZpY2VcblxuICAvKipcbiAgICogVGhlIGZvcm0gY29udGFpbmluZyBmaWx0ZXJzIGFuZCBvcHRpb25zLlxuICAgKi9cbiAgcmVhZG9ubHkgZmlsdGVyRm9ybTogRmlsdGVyRm9ybVxuXG4gIC8qKlxuICAgKiBUaGUgZm9ybSBjb250YWluaW5nIHRoZSBcImltcG9ydCB0byByZWRtaW5lXCIgYnV0dG9uLlxuICAgKi9cbiAgcmVhZG9ubHkgaW1wb3J0Rm9ybTogSW1wb3J0Rm9ybVxuXG4gIC8qKlxuICAgKiBUaGUgdGFibGUgY29udGFpbmluZyBSZWRtaW5lIHRpbWUgZW50cmllcy5cbiAgICovXG4gIHJlYWRvbmx5IHJlZG1pbmVSZXBvcnQ6IFJlZG1pbmVSZXBvcnRcblxuICAvKipcbiAgICogVGhlIHRhYmxlIGNvbnRhaW5pbmcgVG9nZ2wgdGltZSBlbnRyaWVzLlxuICAgKi9cbiAgcmVhZG9ubHkgdG9nZ2xSZXBvcnQ6IFRvZ2dsUmVwb3J0XG5cbiAgc3RhdGljIF9pbnN0YW5jZT86IEFwcGxpY2F0aW9uXG5cbiAgcHVibGljIGNvbnN0cnVjdG9yKFxuICAgIHJlZG1pbmVBUEk6IFJlZG1pbmVBUElTZXJ2aWNlLFxuICAgIGxvY2FsU3RvcmFnZTogTG9jYWxTdG9yYWdlIHwgdW5kZWZpbmVkID0gdW5kZWZpbmVkLFxuICAgIGZpbHRlckZvcm06IEZpbHRlckZvcm0gfCB1bmRlZmluZWQgPSB1bmRlZmluZWQsXG4gICAgcmVkbWluZVJlcG9ydDogUmVkbWluZVJlcG9ydCB8IHVuZGVmaW5lZCA9IHVuZGVmaW5lZCxcbiAgICB0b2dnbFJlcG9ydDogVG9nZ2xSZXBvcnQgfCB1bmRlZmluZWQgPSB1bmRlZmluZWQsXG4gICAgaW1wb3J0Rm9ybTogSW1wb3J0Rm9ybSB8IHVuZGVmaW5lZCA9IHVuZGVmaW5lZFxuICApIHtcbiAgICB0aGlzLnJlZG1pbmVBUEkgPSByZWRtaW5lQVBJXG4gICAgdGhpcy5sb2NhbFN0b3JhZ2UgPSBsb2NhbFN0b3JhZ2UgfHwgbmV3IExvY2FsU3RvcmFnZSgndG9nZ2wycmVkbWluZS4nKVxuICAgIHRoaXMuZmlsdGVyRm9ybSA9IGZpbHRlckZvcm0gfHwgbmV3IEZpbHRlckZvcm0oXG4gICAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZmlsdGVyLWZvcm0nKSBhcyBIVE1MRWxlbWVudCxcbiAgICAgIHRoaXMubG9jYWxTdG9yYWdlXG4gICAgKVxuICAgIHRoaXMucmVkbWluZVJlcG9ydCA9IHJlZG1pbmVSZXBvcnQgfHwgbmV3IFJlZG1pbmVSZXBvcnQoXG4gICAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncmVkbWluZS1yZXBvcnQnKSBhcyBIVE1MRWxlbWVudCxcbiAgICAgIHRoaXMuZmlsdGVyRm9ybSxcbiAgICAgIHRoaXMucmVkbWluZUFQSVxuICAgIClcbiAgICB0aGlzLnRvZ2dsUmVwb3J0ID0gdG9nZ2xSZXBvcnQgfHwgbmV3IFRvZ2dsUmVwb3J0KFxuICAgICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RvZ2dsLXJlcG9ydCcpIGFzIEhUTUxFbGVtZW50LFxuICAgICAgdGhpcy5maWx0ZXJGb3JtLFxuICAgICAgdGhpcy5yZWRtaW5lQVBJXG4gICAgKVxuICAgIHRoaXMuaW1wb3J0Rm9ybSA9IGltcG9ydEZvcm0gfHwgbmV3IEltcG9ydEZvcm0oXG4gICAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaW1wb3J0LWZvcm0nKSBhcyBIVE1MRWxlbWVudCxcbiAgICAgIHRoaXMuZmlsdGVyRm9ybSxcbiAgICAgIHRoaXMucmVkbWluZUFQSSxcbiAgICAgIHRoaXMucmVkbWluZVJlcG9ydCxcbiAgICAgIHRoaXMudG9nZ2xSZXBvcnRcbiAgICApXG4gIH1cblxuICBzdGF0aWMgaW5zdGFuY2UoKTogQXBwbGljYXRpb24ge1xuICAgIGlmICghQXBwbGljYXRpb24uX2luc3RhbmNlKSB7XG4gICAgICBBcHBsaWNhdGlvbi5faW5zdGFuY2UgPSBuZXcgQXBwbGljYXRpb24oXG4gICAgICAgIG5ldyBSZWRtaW5lQVBJU2VydmljZShUMlJfUkVETUlORV9BUElfS0VZKVxuICAgICAgKVxuICAgIH1cblxuICAgIHJldHVybiBBcHBsaWNhdGlvbi5faW5zdGFuY2UgYXMgQXBwbGljYXRpb25cbiAgfVxuXG4gIHB1YmxpYyBpbml0aWFsaXplKCkge1xuICAgIHRoaXMuZmlsdGVyRm9ybS5yZXNldCh7IGRhdGU6IHV0aWxzLmdldERhdGVGcm9tTG9jYXRpb25IYXNoKCkgfSlcbiAgfVxuXG59XG5cbi8qKlxuICogRXhlY3V0ZSB0aGUgVG9nZ2wyUmVkbWluZSBhcHBsaWNhdGlvbi5cbiAqL1xuJCgoKSA9PiB7XG4gIHdpZGdldC5pbml0aWFsaXplKClcbiAgQXBwbGljYXRpb24uaW5zdGFuY2UoKS5pbml0aWFsaXplKClcbn0pXG4iXSwKICAibWFwcGluZ3MiOiAiO0FBS08sSUFBTSxlQUFOLE1BQW1CO0FBQUEsRUFHeEIsWUFBWSxRQUFnQjtBQUMxQixTQUFLLFVBQVU7QUFFZixRQUFJLE9BQU8sT0FBTyxjQUFjLE1BQU0sYUFBYTtBQUNqRCxZQUFNLElBQUksTUFBTSx1Q0FBdUM7QUFBQSxJQUN6RDtBQUFBLEVBQ0Y7QUFBQSxFQUVBLElBQUksU0FBaUI7QUFDbkIsV0FBTyxLQUFLO0FBQUEsRUFDZDtBQUFBLEVBRUEsSUFBVSxLQUFhLFdBQTZCLFFBQXNDO0FBQ3hGLFVBQU0sUUFBUSxPQUFPLGFBQWEsUUFBUSxLQUFLLFNBQVMsR0FBRztBQUMzRCxRQUFJLFVBQVUsTUFBTTtBQUNsQixhQUFPO0FBQUEsSUFDVDtBQUVBLFdBQU87QUFBQSxFQUNUO0FBQUEsRUFFQSxJQUFVLEtBQWEsT0FBbUI7QUFDeEMsUUFBSSxVQUFVLFFBQVEsT0FBTyxVQUFVLGFBQWE7QUFDbEQsYUFBTyxLQUFLLE9BQU8sR0FBRztBQUFBLElBQ3hCO0FBRUEsUUFBSTtBQUNGLGFBQU8sYUFBYSxRQUFRLEtBQUssU0FBUyxLQUFNLE1BQWMsU0FBUyxDQUFDO0FBQ3hFLGFBQU87QUFBQSxJQUNULFNBQVEsR0FBRztBQUNULGNBQVEsTUFBTSxxQ0FBcUMsS0FBSztBQUN4RCxZQUFNLElBQUksTUFBTSwyQkFBMkI7QUFBQSxJQUM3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QUEsSUFDUDtBQUNBLFNBQUssYUFBYSxjQUFjLElBQUk7QUFBQSxNQUNsQyxTQUFTLGVBQWUsYUFBYTtBQUFBLE1BQ3JDLEtBQUs7QUFBQSxNQUNMLEtBQUs7QUFBQSxNQUNMLEtBQUs7QUFBQSxNQUNMLEtBQUs7QUFBQSxJQUNQO0FBQUEsRUFDRjtBQUFBLEVBRUEsT0FBTyxXQUF3QjtBQUM3QixRQUFJLENBQUMsYUFBWSxXQUFXO0FBQzFCLG1CQUFZLFlBQVksSUFBSTtBQUFBLFFBQzFCLElBQUksa0JBQWtCLG1CQUFtQjtBQUFBLE1BQzNDO0FBQUEsSUFDRjtBQUVBLFdBQU8sYUFBWTtBQUFBLEVBQ3JCO0FBQUEsRUFFTyxhQUFhO0FBQ2xCLFNBQUssV0FBVyxNQUFNLEVBQUUsTUFBWSx3QkFBd0IsRUFBRSxDQUFDO0FBQUEsRUFDakU7QUFFRjtBQUtBLEVBQUUsTUFBTTtBQUNOLEVBQU8sV0FBVztBQUNsQixjQUFZLFNBQVMsRUFBRSxXQUFXO0FBQ3BDLENBQUM7IiwKICAibmFtZXMiOiBbImVycm9yIiwgIm1lc3NhZ2UiLCAid29ya3NwYWNlcyIsICJlIiwgInN0YXR1c0xhYmVsIiwgIm1lc3NhZ2UiXQp9Cg==

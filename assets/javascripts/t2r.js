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
      throw "Value could not be stored";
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
      throw `Invalid date: ${date}`;
    }
    for (let i = 3; i <= 6; i++) {
      if (typeof dateParts[i] === "undefined") {
        dateParts[i] = 0;
      }
    }
    for (let i = 1; i <= 6; i++) {
      if (isNaN(dateParts[i])) throw `Invalid date: ${date}`;
    }
    if (dateParts[1] < 1 || dateParts[1] > 12) {
      throw `Invalid date: ${date}`;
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
      throw `Invalid date: ${date}`;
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
      throw 'Error: "' + duration + '" is not a number or an hh:mm string.';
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
      throw `Value cannot be negative: ${value}`;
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
      if (mm > 59) throw error2;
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
    throw error2;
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
        throw "Invalid rounding method.";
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
    if (!opts.url) throw "Missing required parameter: url";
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
          throw `Unrecognized widget: ${widget}`;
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
      if (e instanceof Error) {
        input.setCustomValidity(e.toString());
      } else {
        throw e;
      }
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
    if ("undefined" !== typeof value) {
      $el.val(value).data("selected", null);
    }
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
      throw `Unrecognized status: ${data.status}.`;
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
          throw `Unexpected field: ${name}`;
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
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vYXNzZXRzLnNyYy9qYXZhc2NyaXB0cy90MnIvc3RvcmFnZS50cyIsICIuLi8uLi9hc3NldHMuc3JjL2phdmFzY3JpcHRzL3Qyci9pMThuLnRzIiwgIi4uLy4uL2Fzc2V0cy5zcmMvamF2YXNjcmlwdHMvdDJyL2RhdGV0aW1lLnRzIiwgIi4uLy4uL2Fzc2V0cy5zcmMvamF2YXNjcmlwdHMvdDJyL2ZsYXNoLnRzIiwgIi4uLy4uL2Fzc2V0cy5zcmMvamF2YXNjcmlwdHMvdDJyL3V0aWxzLnRzIiwgIi4uLy4uL2Fzc2V0cy5zcmMvamF2YXNjcmlwdHMvdDJyL3JlcXVlc3QudHMiLCAiLi4vLi4vYXNzZXRzLnNyYy9qYXZhc2NyaXB0cy90MnIvc2VydmljZXMudHMiLCAiLi4vLi4vYXNzZXRzLnNyYy9qYXZhc2NyaXB0cy90MnIvd2lkZ2V0cy50cyIsICIuLi8uLi9hc3NldHMuc3JjL2phdmFzY3JpcHRzL3Qyci9yZW5kZXJlcnMudHMiLCAiLi4vLi4vYXNzZXRzLnNyYy9qYXZhc2NyaXB0cy90MnIudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8qIGVzbGludCBAdHlwZXNjcmlwdC1lc2xpbnQvbm8tZXhwbGljaXQtYW55OiAwICovXG5cbi8qKlxuICogV3JhcHBlciBhcm91bmQgdGhlIGJyb3dzZXIncyBsb2NhbCBzdG9yYWdlLlxuICovXG5leHBvcnQgY2xhc3MgTG9jYWxTdG9yYWdlIHtcbiAgcHJpdmF0ZSByZWFkb25seSBfcHJlZml4OiBzdHJpbmdcblxuICBjb25zdHJ1Y3RvcihwcmVmaXg6IHN0cmluZykge1xuICAgIHRoaXMuX3ByZWZpeCA9IHByZWZpeFxuXG4gICAgaWYgKHR5cGVvZiB3aW5kb3dbJ2xvY2FsU3RvcmFnZSddID09PSAndW5kZWZpbmVkJykge1xuICAgICAgdGhyb3cgbmV3IEVycm9yKFwiTWlzc2luZyBicm93c2VyIGZlYXR1cmU6IGxvY2FsU3RvcmFnZVwiKTtcbiAgICB9XG4gIH1cblxuICBnZXQgcHJlZml4KCk6IHN0cmluZyB7XG4gICAgcmV0dXJuIHRoaXMuX3ByZWZpeFxuICB9XG5cbiAgZ2V0PFR5cGU+KGtleTogc3RyaW5nLCBmYWxsYmFjazogVHlwZSB8IHVuZGVmaW5lZCA9IHVuZGVmaW5lZCk6IHN0cmluZyB8IFR5cGUgfCB1bmRlZmluZWQge1xuICAgIGNvbnN0IHZhbHVlID0gd2luZG93LmxvY2FsU3RvcmFnZS5nZXRJdGVtKHRoaXMucHJlZml4ICsga2V5KVxuICAgIGlmICh2YWx1ZSAhPT0gbnVsbCkge1xuICAgICAgcmV0dXJuIHZhbHVlXG4gICAgfVxuXG4gICAgcmV0dXJuIGZhbGxiYWNrXG4gIH1cblxuICBzZXQ8VHlwZT4oa2V5OiBzdHJpbmcsIHZhbHVlOiBUeXBlKTogVHlwZSB7XG4gICAgaWYgKHZhbHVlID09PSBudWxsIHx8IHR5cGVvZiB2YWx1ZSA9PT0gJ3VuZGVmaW5lZCcpIHtcbiAgICAgIHJldHVybiB0aGlzLmRlbGV0ZShrZXkpXG4gICAgfVxuXG4gICAgdHJ5IHtcbiAgICAgIHdpbmRvdy5sb2NhbFN0b3JhZ2Uuc2V0SXRlbSh0aGlzLnByZWZpeCArIGtleSwgKHZhbHVlIGFzIGFueSkudG9TdHJpbmcoKSlcbiAgICAgIHJldHVybiB2YWx1ZTtcbiAgICB9IGNhdGNoKGUpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ1ZhbHVlIG5vdCByZXByZXNlbnRhYmxlIGFzIHN0cmluZycsIHZhbHVlKVxuICAgICAgdGhyb3cgJ1ZhbHVlIGNvdWxkIG5vdCBiZSBzdG9yZWQnXG4gICAgfVxuICB9XG5cbiAgZGVsZXRlKGtleTogc3RyaW5nKTogYW55IHtcbiAgICBjb25zdCB2YWx1ZSA9IHRoaXMuZ2V0KGtleSlcbiAgICB3aW5kb3cubG9jYWxTdG9yYWdlLnJlbW92ZUl0ZW0odGhpcy5wcmVmaXggKyBrZXkpXG4gICAgcmV0dXJuIHZhbHVlXG4gIH1cbn1cblxuLyoqXG4gKiBBIHN0b3JhZ2UgaGFuZGxlciB0byBzdG9yZSBkYXRhIGluIHRlbXBvcmFyeSBtZW1vcnkuXG4gKlxuICogQWxsIGRhdGEgaXMgbG9zdCB3aGVuIHRoZSBwYWdlIGlzIHJlbG9hZGVkXG4gKi9cbmV4cG9ydCBjbGFzcyBUZW1wb3JhcnlTdG9yYWdlIHtcbiAgZGF0YTogYW55XG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIHRoaXMuZGF0YSA9IHt9XG4gIH1cblxuICBnZXQoa2V5OiBzdHJpbmcsIGZhbGxiYWNrOiBhbnkgPSB1bmRlZmluZWQpOiBhbnkge1xuICAgIGlmICh0eXBlb2YgdGhpcy5kYXRhW2tleV0gIT09ICd1bmRlZmluZWQnKSB7XG4gICAgICByZXR1cm4gdGhpcy5kYXRhW2tleV1cbiAgICB9XG5cbiAgICByZXR1cm4gZmFsbGJhY2tcbiAgfVxuXG4gIHNldDxUeXBlPihrZXk6IHN0cmluZywgdmFsdWU6IFR5cGUpOiBUeXBlIHtcbiAgICBpZiAodmFsdWUgPT09IG51bGwgfHwgdHlwZW9mIHZhbHVlID09PSAndW5kZWZpbmVkJykge1xuICAgICAgdGhpcy5kZWxldGUoa2V5KVxuICAgICAgcmV0dXJuIHZhbHVlXG4gICAgfVxuXG4gICAgdGhpcy5kYXRhW2tleV0gPSB2YWx1ZVxuICAgIHJldHVybiB0aGlzLmRhdGFba2V5XVxuICB9XG5cbiAgZGVsZXRlKGtleTogc3RyaW5nKTogYW55IHtcbiAgICBjb25zdCB2YWx1ZSA9IHRoaXMuZ2V0KGtleSlcblxuICAgIGlmIChrZXkgaW4gdGhpcy5kYXRhKSB7XG4gICAgICBkZWxldGUgdGhpcy5kYXRhW2tleV1cbiAgICB9XG5cbiAgICByZXR1cm4gdmFsdWVcbiAgfVxufVxuIiwgImludGVyZmFjZSBTdHJpbmdNYXAgeyBbaW5kZXg6c3RyaW5nXTogc3RyaW5nIH1cblxuLy8gVUkgdHJhbnNsYXRpb25zLlxuZGVjbGFyZSBjb25zdCBUMlJfVFJBTlNMQVRJT05TOiBTdHJpbmdNYXBcblxuLyoqXG4gKiBFcXVpdmFsZW50IG9mIEkxOG4udCgpLlxuICpcbiAqIEBwYXJhbSB7c3RyaW5nfSBrZXlcbiAqICAgU3RyaW5nIElELlxuICogQHBhcmFtIHt7fX0gdmFyc1xuICogICBLZXktdmFsdWUgcGFpciBvZiB2YXJpYWJsZXMgdG8gcmVwbGFjZS5cbiAqXG4gKiBAZXhhbXBsZVxuICogICBUMlIudCgnaGVsbG8nLCB7IG5hbWU6ICdKdW5pb3InIH0pO1xuICpcbiAqICAgVGhpcyByZXBsYWNlcyAnQG5hbWUnIHdpdGggJ0p1bmlvcicuXG4gKlxuICogQHJldHVybnMge3N0cmluZ31cbiAqICAgVHJhbnNsYXRlZCBzdHJpbmcgaWYgYXZhaWxhYmxlLlxuICovXG5leHBvcnQgZnVuY3Rpb24gdHJhbnNsYXRlKGtleTogc3RyaW5nLCB2YXJzOiBTdHJpbmdNYXAgPSB7fSk6IHN0cmluZyB7XG4gIGlmICh0eXBlb2YgVDJSX1RSQU5TTEFUSU9OU1trZXldID09PSAndW5kZWZpbmVkJykge1xuICAgIGNvbnN0IGxhbmcgPSAkKCdodG1sJykuYXR0cignbGFuZycpIHx8ICc/PydcbiAgICByZXR1cm4gYHRyYW5zbGF0aW9uIG1pc3Npbmc6ICR7bGFuZ30uJHtrZXl9YFxuICB9XG5cbiAgbGV0IHJlc3VsdDogc3RyaW5nID0gVDJSX1RSQU5TTEFUSU9OU1trZXldO1xuICBmb3IgKGNvbnN0IG5hbWUgaW4gdmFycykge1xuICAgIHJlc3VsdCA9IHJlc3VsdC5yZXBsYWNlKCdAJyArIG5hbWUsIHZhcnNbbmFtZV0pXG4gIH1cblxuICByZXR1cm4gcmVzdWx0O1xufVxuIiwgIi8qKlxuICogQSB3cmFwcGVyIGZvciBKYXZhU2NyaXB0J3MgRGF0ZSBvYmplY3QuXG4gKi9cbmV4cG9ydCBjbGFzcyBEYXRlVGltZSB7XG5cbiAgcmVhZG9ubHkgZGF0ZTogRGF0ZTtcblxuICBjb25zdHJ1Y3RvcihkYXRlOiBEYXRlIHwgdW5kZWZpbmVkID0gdW5kZWZpbmVkKSB7XG4gICAgdGhpcy5kYXRlID0gZGF0ZSB8fCBuZXcgRGF0ZSgpXG4gIH1cblxuICAvKipcbiAgICogRm9ybWF0IGRhdGUgYXMgWVlZWS1NTS1ERC5cbiAgICpcbiAgICogQHBhcmFtIHtEYXRlfSBkYXRlXG4gICAqICAgQSBkYXRlLlxuICAgKlxuICAgKiBAcmV0dXJucyB7U3RyaW5nfVxuICAgKiAgIEhUTUwtZnJpZW5kbHkgZGF0ZSwgZS5nLiAyMDIxLTAyLTI4LlxuICAgKi9cbiAgdG9IVE1MRGF0ZVN0cmluZygpOiBzdHJpbmcge1xuICAgIGNvbnN0IHl5eXkgPSB0aGlzLmRhdGUuZ2V0RnVsbFllYXIoKTtcbiAgICBjb25zdCBtbSA9ICh0aGlzLmRhdGUuZ2V0TW9udGgoKSArIDEpLnRvU3RyaW5nKCkucGFkU3RhcnQoMiwgJzAnKVxuICAgIGNvbnN0IGRkID0gdGhpcy5kYXRlLmdldERhdGUoKS50b1N0cmluZygpLnBhZFN0YXJ0KDIsICcwJylcblxuICAgIHJldHVybiBgJHt5eXl5fS0ke21tfS0ke2RkfWBcbiAgfVxuXG4gIC8qKlxuICAgKiBGb3JtYXQgZGF0ZSBpbiBJU08gZm9ybWF0LlxuICAgKlxuICAgKiBFeGFtcGxlOiAyMDIxLTA4LTI4VDEwOjMyOjQzLjE0NFpcbiAgICpcbiAgICogQHBhcmFtIHplcm9UaW1lXG4gICAqICAgV2hldGhlciB0aW1lIHNob3VsZCBiZSBzZXQgdG8gMDA6MDA6MDAuXG4gICAqL1xuICB0b0lTT1N0cmluZyh6ZXJvVGltZSA9IGZhbHNlKTogc3RyaW5nIHtcbiAgICBpZiAoIXplcm9UaW1lKSB7XG4gICAgICByZXR1cm4gdGhpcy5kYXRlLnRvSVNPU3RyaW5nKClcbiAgICB9XG5cbiAgICByZXR1cm4gdGhpcy5kYXRlLnRvSVNPU3RyaW5nKCkuc3BsaXQoJ1QnKVswXSArICdUMDA6MDA6MDAuMDAwWidcbiAgfVxuXG4gIC8qKlxuICAgKiBDcmVhdGVzIGFuIGluc3RhbmNlIGZyb20gYSBkYXRlIHN0cmluZy5cbiAgICpcbiAgICogQHBhcmFtIHtzdHJpbmd9IGRhdGVcbiAgICogICBUaGUgc3RyaW5nIHRvIHBhcnNlIGFzIGEgZGF0ZS5cbiAgICpcbiAgICogQHJldHVybnMge0RhdGVUaW1lfHVuZGVmaW5lZH1cbiAgICogICBUaGUgZGF0ZSBhcyBhbiBvYmplY3QuXG4gICAqL1xuICBzdGF0aWMgZnJvbVN0cmluZyhkYXRlOiBzdHJpbmcpOiBEYXRlVGltZSB7XG4gICAgLy8gRG9uJ3QgdXNlIERhdGUucGFyc2UoKSBhcyBpdCB3b3JrcyBkaWZmZXJlbnRseSBkZXBlbmRpbmcgb24gdGhlIGJyb3dzZXIuXG4gICAgY29uc3QgZGF0ZVBhcnRzOiBudW1iZXJbXSA9IGRhdGUuc3BsaXQoL1teXFxkXS8pLm1hcCgocGFydCkgPT4ge1xuICAgICAgcmV0dXJuIHBhcnNlSW50KHBhcnQpXG4gICAgfSk7XG5cbiAgICAvLyBNdXN0IGhhdmUgYXQgbGVhc3QgdGhlIFwiZGF0ZVwiIHBhcnQuXG4gICAgaWYgKGRhdGVQYXJ0cy5sZW5ndGggPCAzKSB7XG4gICAgICB0aHJvdyBgSW52YWxpZCBkYXRlOiAke2RhdGV9YFxuICAgIH1cblxuICAgIC8vIEFzc3VtZSB0aW1lIHBhcnRzIHRvIGJlIDAwIGlmIG5vdCBkZWZpbmVkLlxuICAgIGZvciAobGV0IGkgPSAzOyBpIDw9IDY7IGkrKykge1xuICAgICAgaWYgKHR5cGVvZiBkYXRlUGFydHNbaV0gPT09ICd1bmRlZmluZWQnKSB7XG4gICAgICAgIGRhdGVQYXJ0c1tpXSA9IDA7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gTm8gcGFydCBvZiB0aGUgZGF0ZSBjYW4gYmUgbm9uLW51bWVyaWMuXG4gICAgZm9yIChsZXQgaSA9IDE7IGkgPD0gNjsgaSsrKSB7XG4gICAgICBpZiAoaXNOYU4oZGF0ZVBhcnRzW2ldKSkgdGhyb3cgYEludmFsaWQgZGF0ZTogJHtkYXRlfWBcbiAgICB9XG5cbiAgICBpZiAoZGF0ZVBhcnRzWzFdIDwgMSB8fCBkYXRlUGFydHNbMV0gPiAxMikge1xuICAgICAgdGhyb3cgYEludmFsaWQgZGF0ZTogJHtkYXRlfWBcbiAgICB9XG5cbiAgICB0cnkge1xuICAgICAgcmV0dXJuIG5ldyBEYXRlVGltZShuZXcgRGF0ZShcbiAgICAgICAgZGF0ZVBhcnRzWzBdLFxuICAgICAgICBkYXRlUGFydHNbMV0gLSAxLFxuICAgICAgICBkYXRlUGFydHNbMl0sXG4gICAgICAgIGRhdGVQYXJ0c1szXSxcbiAgICAgICAgZGF0ZVBhcnRzWzRdLFxuICAgICAgICBkYXRlUGFydHNbNV0sXG4gICAgICAgIGRhdGVQYXJ0c1s2XVxuICAgICAgKSk7XG4gICAgfSBjYXRjaChlKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdJbnZhbGlkIGRhdGUnLCBkYXRlKVxuICAgICAgdGhyb3cgYEludmFsaWQgZGF0ZTogJHtkYXRlfWBcbiAgICB9XG4gIH1cblxufVxuXG5leHBvcnQgZW51bSBEdXJhdGlvblJvdW5kaW5nTWV0aG9kIHtcbiAgVXAgPSAnVScsXG4gIERvd24gPSAnRCcsXG4gIFJlZ3VsYXIgPSAnUidcbn1cblxuLyoqXG4gKiBUb2dnbCB0byBSZWRtaW5lIHRpbWUgZHVyYXRpb24uXG4gKlxuICogQHBhcmFtIHtzdHJpbmd9XG4gKiAgIEEgZHVyYXRpb24gYXMgaGg6bW0gb3Igc2Vjb25kcy5cbiAqL1xuZXhwb3J0IGNsYXNzIER1cmF0aW9uIHtcblxuICAvLyBOdW1iZXIgb2Ygc2Vjb25kcyBpbiB0aGUgZHVyYXRpb24uXG4gIHByaXZhdGUgX3NlY29uZHM6IG51bWJlcjtcblxuICAvKipcbiAgICogQ3JlYXRlcyBhIER1cmF0aW9uIG9iamVjdC5cbiAgICpcbiAgICogQHBhcmFtIGR1cmF0aW9uIFtPcHRpb25hbF0gQSBkdXJhdGlvbi5cbiAgICpcbiAgICogQGV4YW1wbGUgZCA9IER1cmF0aW9uKDkwKVxuICAgKiBAZXhhbXBsZSBkID0gRHVyYXRpb24oJzkwJylcbiAgICogQGV4YW1wbGUgZCA9IER1cmF0aW9uKCcxOjMwJylcbiAgICovXG4gIGNvbnN0cnVjdG9yKGR1cmF0aW9uOiBudW1iZXIgfCBzdHJpbmcgPSAwKSB7XG4gICAgdGhpcy5fc2Vjb25kcyA9IDBcbiAgICBkdXJhdGlvbiA9IGR1cmF0aW9uIHx8IDA7XG5cbiAgICBpZiAoJ251bWJlcicgPT09IHR5cGVvZiBkdXJhdGlvbikge1xuICAgICAgdGhpcy5zZWNvbmRzID0gZHVyYXRpb247XG4gICAgICByZXR1cm5cbiAgICB9XG5cbiAgICBpZiAoZHVyYXRpb24ubWF0Y2goL15cXGQrJC8pKSB7XG4gICAgICB0aGlzLnNlY29uZHMgPSBwYXJzZUludChkdXJhdGlvbilcbiAgICAgIHJldHVyblxuICAgIH1cblxuICAgIHRyeSB7XG4gICAgICB0aGlzLnNldEhITU0oZHVyYXRpb24pO1xuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgIHRocm93ICdFcnJvcjogXCInICsgZHVyYXRpb24gKyAnXCIgaXMgbm90IGEgbnVtYmVyIG9yIGFuIGhoOm1tIHN0cmluZy4nO1xuICAgIH1cbiAgfVxuXG4gIGdldCBob3VycygpOiBudW1iZXIge1xuICAgIHJldHVybiBNYXRoLmZsb29yKHRoaXMuX3NlY29uZHMgLyAzNjAwKVxuICB9XG5cbiAgZ2V0IG1pbnV0ZXMoKTogbnVtYmVyIHtcbiAgICByZXR1cm4gTWF0aC5mbG9vcih0aGlzLl9zZWNvbmRzIC8gNjApXG4gIH1cblxuICBnZXQgc2Vjb25kcygpOiBudW1iZXIge1xuICAgIHJldHVybiB0aGlzLl9zZWNvbmRzXG4gIH1cblxuICBzZXQgc2Vjb25kcyh2YWx1ZTogbnVtYmVyKSB7XG4gICAgaWYgKHZhbHVlIDwgMCkge1xuICAgICAgdGhyb3cgYFZhbHVlIGNhbm5vdCBiZSBuZWdhdGl2ZTogJHt2YWx1ZX1gXG4gICAgfVxuXG4gICAgdGhpcy5fc2Vjb25kcyA9IHZhbHVlXG4gIH1cblxuICAvKipcbiAgICogU2V0cyBkdXJhdGlvbiBmcm9tIGhvdXJzIGFuZCBtaW51dGVzLlxuICAgKlxuICAgKiBTdXBwb3J0ZWQgZm9ybWF0czpcbiAgICogICAtIDIgPSAyaCAwMG1cbiAgICogICAtIDI6MzAgPSAyaCAzMG1cbiAgICogICAtIDo1ID0gMGggNW1cbiAgICogICAtIDozMCA9IDBoIDMwbVxuICAgKiAgIC0gMi41MCA9IDJoIDMwbVxuICAgKiAgIC0gLjUgPSAwaCAzMG1cbiAgICpcbiAgICogQHBhcmFtIHtzdHJpbmd9IGhobW1cbiAgICovXG4gIHNldEhITU0oaGhtbTogc3RyaW5nKTogdm9pZCB7XG4gICAgbGV0IHBhcnRzOiBzdHJpbmdbXSA9IFtdXG4gICAgbGV0IHBhdHRlcm46IFJlZ0V4cFxuICAgIGxldCBoaDogbnVtYmVyIHwgbnVsbFxuICAgIGxldCBtbTogbnVtYmVyIHwgbnVsbFxuICAgIGNvbnN0IGVycm9yID0gYEludmFsaWQgaGg6bW0gZm9ybWF0OiAke2hobW19YFxuXG4gICAgLy8gUGFyc2UgaGggb25seS4gRXg6IDIgPSAyaCAwMG0uXG4gICAgcGF0dGVybiA9IC9eKFxcZHswLDJ9KSQvXG4gICAgaWYgKGhobW0ubWF0Y2gocGF0dGVybikpIHtcbiAgICAgIGNvbnN0IG1hdGNoZXMgPSBoaG1tLm1hdGNoKHBhdHRlcm4pIGFzIFJlZ0V4cE1hdGNoQXJyYXlcbiAgICAgIGhoID0gcGFyc2VJbnQobWF0Y2hlcy5wb3AoKSBhcyBzdHJpbmcpXG4gICAgICB0aGlzLnNlY29uZHMgPSBoaCAqIDYwICogNjBcbiAgICAgIHJldHVyblxuICAgIH1cblxuICAgIC8vIFBhcnNlIGhoOm1tIGR1cmF0aW9uLiBFeDogMjozMCA9IDJoIDMwbS5cbiAgICBwYXR0ZXJuID0gL14oXFxkezAsMn0pOihcXGR7MCwyfSkkLztcbiAgICBpZiAoaGhtbS5tYXRjaChwYXR0ZXJuKSkge1xuICAgICAgY29uc3QgbWF0Y2hlcyA9IGhobW0ubWF0Y2gocGF0dGVybikgYXMgUmVnRXhwTWF0Y2hBcnJheVxuICAgICAgcGFydHMgPSBtYXRjaGVzLnNsaWNlKC0yKVxuICAgICAgbW0gPSBwYXJzZUludChwYXJ0cy5wb3AoKSB8fCAnMCcpXG4gICAgICBoaCA9IHBhcnNlSW50KHBhcnRzLnBvcCgpIHx8ICcwJylcblxuICAgICAgaWYgKG1tID4gNTkpIHRocm93IGVycm9yXG5cbiAgICAgIHRoaXMuc2Vjb25kcyA9IGhoICogNjAgKiA2MCArIG1tICogNjBcbiAgICAgIHJldHVyblxuICAgIH1cblxuICAgIC8vIFBhcnNlIGhoLm1tIGFzIGRlY2ltYWwuIEV4OiAyLjUgPSAyaCAzMG0uXG4gICAgcGF0dGVybiA9IC9eKFxcZHswLDJ9KVxcLihcXGR7MSwyfSkkL1xuICAgIGlmIChoaG1tLm1hdGNoKHBhdHRlcm4pKSB7XG4gICAgICBjb25zdCBtYXRjaGVzID0gaGhtbS5tYXRjaChwYXR0ZXJuKSBhcyBSZWdFeHBNYXRjaEFycmF5XG4gICAgICBwYXJ0cyA9IG1hdGNoZXMuc2xpY2UoLTIpXG4gICAgICBoaCA9IHBhcnNlSW50KHBhcnRzWzBdIHx8ICcwJylcbiAgICAgIGhoID0gTWF0aC5yb3VuZChoaClcbiAgICAgIG1tID0gcGFyc2VJbnQocGFydHNbMV0gfHwgJzAnKVxuICAgICAgbW0gPSAoNjAgKiBtbSkgLyBNYXRoLnBvdygxMCwgcGFydHNbMV0ubGVuZ3RoKVxuXG4gICAgICB0aGlzLnNlY29uZHMgPSBoaCAqIDYwICogNjAgKyBtbSAqIDYwXG4gICAgICByZXR1cm5cbiAgICB9XG5cbiAgICB0aHJvdyBlcnJvclxuICB9XG5cbiAgLyoqXG4gICAqIEdldHMgdGhlIGR1cmF0aW9uIGFzIGhvdXJzIGFuZCBtaW51dGVzLlxuICAgKlxuICAgKiBAcmV0dXJuIHN0cmluZ1xuICAgKiAgIFRpbWUgaW4gaGg6bW0gZm9ybWF0LlxuICAgKi9cbiAgYXNISE1NKCk6IHN0cmluZyB7XG4gICAgY29uc3QgaGg6IHN0cmluZyA9IHRoaXMuaG91cnMudG9TdHJpbmcoKS5wYWRTdGFydCgyLCAnMCcpXG4gICAgY29uc3QgbW06IHN0cmluZyA9ICh0aGlzLm1pbnV0ZXMgJSA2MCkudG9TdHJpbmcoKS5wYWRTdGFydCgyLCAnMCcpXG5cbiAgICByZXR1cm4gYCR7aGh9OiR7bW19YFxuICB9XG5cbiAgLyoqXG4gICAqIEdldHMgdGhlIGR1cmF0aW9uIGFzIGhvdXJzIGluIGRlY2ltYWxzLlxuICAgKlxuICAgKiBAcmV0dXJuIHN0cmluZ1xuICAgKiAgIFRpbWUgaW4gaG91cnMgKGRlY2ltYWwpLiBFeDogMS41IGZvciAxIGhyIDMwIG1pbi5cbiAgICovXG4gIGFzRGVjaW1hbCgpOiBzdHJpbmcge1xuICAgIC8vIE9ubHkgY29uc2lkZXIgZnVsbCBtaW51dGVzLlxuICAgIGNvbnN0IGhvdXJzOiBudW1iZXIgPSB0aGlzLm1pbnV0ZXMgLyA2MFxuICAgIC8vIENvbnZlcnQgdG8gaG91cnMuIEV4OiAwaCAyNW0gYmVjb21lcyAwLjQxNi5cbiAgICBjb25zdCBvdXRwdXQ6IHN0cmluZyA9IGhvdXJzLnRvRml4ZWQoMylcbiAgICAvLyBTaW5jZSB0b0ZpeGVkIHJvdW5kcyBvZmYgdGhlIGxhc3QgZGlnaXQsIHdlIGlnbm9yZSBpdC5cbiAgICByZXR1cm4gb3V0cHV0LnN1YnN0cigwLCBvdXRwdXQubGVuZ3RoIC0gMSk7XG4gIH1cblxuICBhZGQob3RoZXI6IER1cmF0aW9uKTogdm9pZCB7XG4gICAgdGhpcy5zZWNvbmRzID0gdGhpcy5zZWNvbmRzICsgb3RoZXIuc2Vjb25kc1xuICB9XG5cbiAgc3ViKG90aGVyOiBEdXJhdGlvbik6IHZvaWQge1xuICAgIC8vIER1cmF0aW9uIGNhbm5vdCBiZSBuZWdhdGl2ZS5cbiAgICB0aGlzLnNlY29uZHMgPSBNYXRoLm1heCh0aGlzLnNlY29uZHMgLSBvdGhlci5zZWNvbmRzLCAwKVxuICB9XG5cbiAgLyoqXG4gICAqIFJvdW5kcyB0byB0aGUgbmVhcmVzdCBtaW51dGVzLlxuICAgKlxuICAgKiBAcGFyYW0geyp9IG1pbnV0ZXNcbiAgICogICBOdW1iZXIgb2YgbWludXRlcyB0byByb3VuZCB0by4gRXg6IDUsIDEwIG9yIDE1LlxuICAgKiBAcGFyYW0ge0R1cmF0aW9uUm91bmRpbmdNZXRob2R9IG1ldGhvZFxuICAgKiAgIFJvdW5kaW5nIGxvZ2ljLlxuICAgKi9cbiAgcm91bmRUbyhtaW51dGVzOiBudW1iZXIsIG1ldGhvZDogRHVyYXRpb25Sb3VuZGluZ01ldGhvZCk6IHZvaWQge1xuICAgIGlmICgwID09PSBtaW51dGVzKSByZXR1cm5cbiAgICBjb25zdCBzZWNvbmRzOiBudW1iZXIgPSBtaW51dGVzICogNjA7XG5cbiAgICAvLyBEbyBub3RoaW5nIGlmIG5vIGNvcnJlY3Rpb24gLyByb3VuZGluZyBpcyByZXF1aXJlZC5cbiAgICBjb25zdCBjb3JyZWN0aW9uOiBudW1iZXIgPSB0aGlzLnNlY29uZHMgJSBzZWNvbmRzO1xuICAgIGlmIChjb3JyZWN0aW9uID09PSAwKSByZXR1cm5cblxuICAgIC8vIFJvdW5kIGFjY29yZGluZyB0byByb3VuZGluZyBtZXRob2QuXG4gICAgc3dpdGNoIChtZXRob2QpIHtcbiAgICAgIGNhc2UgRHVyYXRpb25Sb3VuZGluZ01ldGhvZC5SZWd1bGFyOlxuICAgICAgICBpZiAoY29ycmVjdGlvbiA+PSBzZWNvbmRzIC8gMikge1xuICAgICAgICAgIHRoaXMucm91bmRUbyhtaW51dGVzLCBEdXJhdGlvblJvdW5kaW5nTWV0aG9kLlVwKTtcbiAgICAgICAgfVxuICAgICAgICBlbHNlIHtcbiAgICAgICAgICB0aGlzLnJvdW5kVG8obWludXRlcywgRHVyYXRpb25Sb3VuZGluZ01ldGhvZC5Eb3duKTtcbiAgICAgICAgfVxuICAgICAgICBicmVhaztcblxuICAgICAgY2FzZSBEdXJhdGlvblJvdW5kaW5nTWV0aG9kLlVwOlxuICAgICAgICB0aGlzLmFkZChuZXcgRHVyYXRpb24oc2Vjb25kcyAtIGNvcnJlY3Rpb24pKTtcbiAgICAgICAgYnJlYWs7XG5cbiAgICAgIGNhc2UgRHVyYXRpb25Sb3VuZGluZ01ldGhvZC5Eb3duOlxuICAgICAgICB0aGlzLnN1YihuZXcgRHVyYXRpb24oY29ycmVjdGlvbikpO1xuICAgICAgICBicmVhaztcblxuICAgICAgZGVmYXVsdDpcbiAgICAgICAgdGhyb3cgJ0ludmFsaWQgcm91bmRpbmcgbWV0aG9kLic7XG4gICAgfVxuICB9XG59XG4iLCAiZW51bSBUeXBlIHtcbiAgTm90aWNlID0gJ25vdGljZScsXG4gIEVycm9yID0gJ2Vycm9yJyxcbiAgV2FybmluZyA9ICd3YXJuaW5nJ1xufVxuXG4vKipcbiAqIERpc3BsYXlzIGEgcmFpbHMtc3R5bGUgZmxhc2ggbWVzc2FnZS5cbiAqL1xuZnVuY3Rpb24gbWVzc2FnZSh0ZXh0OiBzdHJpbmcsIHR5cGU6IFR5cGUgPSBUeXBlLk5vdGljZSk6IHZvaWQge1xuICBjb25zdCBodG1sID0gdGV4dC50cmltKClcblxuICAvLyBTZXZlcmFsIHJlcXVlc3RzIGNhbiBmYWlsIGZvciB0aGUgc2FtZSByZWFzb24sIGUuZy4gd2hlbiBpbXBvcnRpbmcgbWFueVxuICAvLyBlbnRyaWVzOyBzaG93IGVhY2ggbWVzc2FnZSBvbmx5IG9uY2UuXG4gIGNvbnN0IG5vcm1hbGl6ZWQgPSAkKCc8ZGl2IC8+JykuaHRtbChodG1sKS5odG1sKClcbiAgY29uc3QgaXNTaG93biA9ICQoYCNjb250ZW50ID4gLmZsYXNoLnQyci4ke3R5cGV9YClcbiAgICAudG9BcnJheSgpXG4gICAgLnNvbWUoKGVsKSA9PiBlbC5pbm5lckhUTUwgPT09IG5vcm1hbGl6ZWQpXG4gIGlmIChpc1Nob3duKSByZXR1cm5cblxuICAkKCcjY29udGVudCcpLnByZXBlbmQoYDxkaXYgY2xhc3M9XCJmbGFzaCB0MnIgJHt0eXBlfVwiPiR7aHRtbH08L2Rpdj5gKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGVycm9yKHRleHQ6IHN0cmluZyk6IHZvaWQge1xuICBtZXNzYWdlKHRleHQsIFR5cGUuRXJyb3IpXG59XG5cbmV4cG9ydCBmdW5jdGlvbiB3YXJuaW5nKHRleHQ6IHN0cmluZyk6IHZvaWQge1xuICBtZXNzYWdlKHRleHQsIFR5cGUuV2FybmluZylcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIG5vdGljZSh0ZXh0OiBzdHJpbmcpOiB2b2lkIHtcbiAgbWVzc2FnZSh0ZXh0LCBUeXBlLk5vdGljZSlcbn1cblxuLyoqXG4gKiBDbGVhcnMgYWxsIGZsYXNoIG1lc3NhZ2VzLlxuICovXG5leHBvcnQgZnVuY3Rpb24gY2xlYXIoKTogdm9pZCB7XG4gICQoJy50MnIuZmxhc2gnKS5yZW1vdmUoKTtcbn1cbiIsICJpbXBvcnQgKiBhcyBkYXRldGltZSBmcm9tIFwiLi9kYXRldGltZS5qc1wiXG5cbi8qKlxuICogUmVwbGFjZXMgY2VydGFpbiBjaGFyYWN0ZXJzIHdpdGggSFRNTCBlbnRpdGllcy5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGh0bWxFbnRpdHlFbmNvZGUoc3RyOiBzdHJpbmcpOiBzdHJpbmcge1xuICByZXR1cm4gJCgnPGRpdiAvPicpXG4gICAgLnRleHQoc3RyKVxuICAgIC50ZXh0KClcbiAgICAucmVwbGFjZSgvXCIvZywgJyZxdW90OycpXG4gICAgLnJlcGxhY2UoLycvZywgJyZhcG9zOycpXG4gICAgLnJlcGxhY2UoLzwvZywgJyZsdDsnKVxuICAgIC5yZXBsYWNlKC8+L2csICcmZ3Q7Jyk7XG59XG5cbi8qKlxuICogR2V0cyBkYXRlIGZyb20gd2luZG93LmxvY2F0aW9uLmhhc2guXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBnZXREYXRlRnJvbUxvY2F0aW9uSGFzaCgpOiBzdHJpbmcgfCB1bmRlZmluZWQge1xuICBjb25zdCBtYXRjaGVzID0gd2luZG93LmxvY2F0aW9uLmhhc2gubWF0Y2goL14jPyhbXFxkXXs0fS1bXFxkXXsyfS1bXFxkXXsyfSkkLyk7XG4gIGlmICghbWF0Y2hlcykgcmV0dXJuXG5cbiAgY29uc3QgbWF0Y2g6IHN0cmluZyA9IG1hdGNoZXMucG9wKCkgYXMgc3RyaW5nXG4gIHRyeSB7XG4gICAgcmV0dXJuIGRhdGV0aW1lLkRhdGVUaW1lLmZyb21TdHJpbmcobWF0Y2gpLnRvSFRNTERhdGVTdHJpbmcoKVxuICB9IGNhdGNoKGUpIHtcbiAgICBjb25zb2xlLmRlYnVnKCdEYXRlIG5vdCBkZXRlY3RlZCBpbiBVUkwgZnJhZ21lbnQnKVxuICB9XG59XG5cbi8qKlxuICogRXZlbnQgQ2FsbGJhY2suXG4gKlxuICogQ2FsbGJhY2tzIGZvciBjdXN0b20gZXZlbnRzLlxuICovXG5leHBvcnQgaW50ZXJmYWNlIEV2ZW50TGlzdGVuZXIgeyAoKTogdm9pZCB9XG5cbi8qKlxuICogRXZlbnQgTWFuYWdlci5cbiAqXG4gKiBIYW5kbGVzIHJlZ2lzdHJ5IGFuZCBkaXNwYXRjaCBvZiBldmVudHMuXG4gKi9cbmV4cG9ydCBjbGFzcyBFdmVudE1hbmFnZXIge1xuICByZWFkb25seSBsaXN0ZW5lcnM6IHsgW2luZGV4OiBzdHJpbmddOiBFdmVudExpc3RlbmVyW10gfVxuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIHRoaXMubGlzdGVuZXJzID0ge31cbiAgfVxuXG4gIHB1YmxpYyBvbihldmVudE5hbWU6IHN0cmluZywgY2FsbGJhY2s6IEV2ZW50TGlzdGVuZXIpOiB2b2lkIHtcbiAgICBpZiAodHlwZW9mIHRoaXMubGlzdGVuZXJzW2V2ZW50TmFtZV0gPT09ICd1bmRlZmluZWQnKSB7XG4gICAgICB0aGlzLmxpc3RlbmVyc1tldmVudE5hbWVdID0gW11cbiAgICB9XG5cbiAgICB0aGlzLmxpc3RlbmVyc1tldmVudE5hbWVdLnB1c2goY2FsbGJhY2spXG4gIH1cblxuICBwdWJsaWMgdHJpZ2dlcihldmVudE5hbWU6IHN0cmluZyk6IHZvaWQge1xuICAgIGlmICh0eXBlb2YgdGhpcy5saXN0ZW5lcnNbZXZlbnROYW1lXSA9PT0gJ3VuZGVmaW5lZCcpIHJldHVyblxuXG4gICAgZm9yIChjb25zdCBsaXN0ZW5lciBvZiB0aGlzLmxpc3RlbmVyc1tldmVudE5hbWVdKSB7XG4gICAgICBsaXN0ZW5lcigpXG4gICAgfVxuICB9XG59XG4iLCAiLyoqXG4gKiBFeHRyYWN0cyBhIGRpc3BsYXlhYmxlIGVycm9yIG1lc3NhZ2UgZnJvbSBhIGZhaWxlZCByZXF1ZXN0LlxuICpcbiAqIFBsdWdpbiBlbmRwb2ludHMgcmVzcG9uZCB3aXRoIHtcImVycm9yc1wiOiAuLi59LCB3aGVyZSBlcnJvcnMgaXMgYSBzdHJpbmcgb3JcbiAqIGFuIGFycmF5IG9mIHN0cmluZ3MuIFJldHVybnMgbnVsbCBpZiBubyBzaG9ydCwgbm9uLWVtcHR5IG1lc3NhZ2UgaXMgZm91bmQsXG4gKiBlLmcuIHdoZW4gdGhlIHJlc3BvbnNlIGlzIGFuIEhUTUwgZXJyb3IgcGFnZS5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGdldFJlcXVlc3RFcnJvck1lc3NhZ2UoeGhyPzogeyByZXNwb25zZUpTT04/OiB7IGVycm9ycz86IHVua25vd24gfSB9KTogc3RyaW5nIHwgbnVsbCB7XG4gIGNvbnN0IGVycm9ycyA9IHhociAmJiB4aHIucmVzcG9uc2VKU09OID8geGhyLnJlc3BvbnNlSlNPTi5lcnJvcnMgOiB1bmRlZmluZWRcbiAgY29uc3QgbWVzc2FnZXMgPSAoQXJyYXkuaXNBcnJheShlcnJvcnMpID8gZXJyb3JzIDogW2Vycm9yc10pXG4gICAgLmZpbHRlcigoZSk6IGUgaXMgc3RyaW5nID0+IHR5cGVvZiBlID09PSAnc3RyaW5nJylcbiAgICAubWFwKChlKSA9PiBlLnRyaW0oKSlcbiAgICAuZmlsdGVyKChlKSA9PiBlLmxlbmd0aCA+IDAgJiYgZS5sZW5ndGggPD0gMjAwKVxuXG4gIHJldHVybiBtZXNzYWdlcy5sZW5ndGggPiAwID8gbWVzc2FnZXMuam9pbignICcpIDogbnVsbFxufVxuXG4vKipcbiAqIFJlcXVlc3QgUXVldWUuXG4gKlxuICogU2VxdWVudGlhbGx5IGV4ZWN1dGVzIEFKQVggcmVxdWVzdHMuXG4gKi9cbmV4cG9ydCBjbGFzcyBSZXF1ZXN0UXVldWUge1xuXG4gIC8qKlxuICAgKiBSZXF1ZXN0cyB0byBiZSBwcm9jZXNzZWQuXG4gICAqIEBwcml2YXRlXG4gICAqL1xuICBwcml2YXRlIF9pdGVtczogSlF1ZXJ5LkFqYXhTZXR0aW5nc1tdXG5cbiAgLyoqXG4gICAqIFdoZXRoZXIgYSByZXF1ZXN0IGlzIGluIHByb2dyZXNzLlxuICAgKiBAcHJpdmF0ZVxuICAgKi9cbiAgcHJpdmF0ZSBfcmVxdWVzdEluUHJvZ3Jlc3M6IGJvb2xlYW5cblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICB0aGlzLl9pdGVtcyA9IFtdXG4gICAgdGhpcy5fcmVxdWVzdEluUHJvZ3Jlc3MgPSBmYWxzZVxuICB9XG5cbiAgLyoqXG4gICAqIE51bWJlciBvZiByZXF1ZXN0cyBjdXJyZW50bHkgaW4gdGhlIHF1ZXVlLlxuICAgKi9cbiAgZ2V0IGxlbmd0aCgpOiBudW1iZXIge1xuICAgIHJldHVybiB0aGlzLl9pdGVtcy5sZW5ndGhcbiAgfVxuXG4gIC8qKlxuICAgKiBBZGRzIGFuIEFKQVggcmVxdWVzdCB0byB0aGUgZXhlY3V0aW9uIHF1ZXVlLlxuICAgKlxuICAgKiBSZXF1ZXN0cyBiZSBleGVjdXRlZCBvbmUgYWZ0ZXIgdGhlIG90aGVyIHVudGlsIGFsbCBpdGVtcyBpbiB0aGUgcXVldWUgaGF2ZVxuICAgKiBiZWVuIHByb2Nlc3NlZC5cbiAgICovXG4gIGFkZEl0ZW0ob3B0czogSlF1ZXJ5LkFqYXhTZXR0aW5ncyk6IHZvaWQge1xuICAgIHRoaXMuX2l0ZW1zLnB1c2gob3B0cylcbiAgICB0aGlzLnByb2Nlc3NJdGVtKClcbiAgfVxuXG4gIC8qKlxuICAgKiBQcm9jZXNzZXMgdGhlIG5leHQgcmVxdWVzdC5cbiAgICovXG4gIHByb2Nlc3NJdGVtKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLmxlbmd0aCA9PT0gMCB8fCB0aGlzLl9yZXF1ZXN0SW5Qcm9ncmVzcykgcmV0dXJuXG4gICAgdGhpcy5fcmVxdWVzdEluUHJvZ3Jlc3MgPSB0cnVlO1xuXG4gICAgY29uc3QgdGhhdCA9IHRoaXNcbiAgICBjb25zdCBvcHRzID0gdGhpcy5faXRlbXMuc2hpZnQoKVxuICAgIGlmIChvcHRzID09PSB1bmRlZmluZWQpIHtcbiAgICAgIHJldHVyblxuICAgIH1cblxuICAgIGNvbnNvbGUuZGVidWcoJ1Byb2Nlc3NpbmcgQUpBWCBxdWV1ZSAoJyArIHRoaXMubGVuZ3RoICsgJyByZW1haW5pbmcpLicsIG9wdHMpXG5cbiAgICBjb25zdCBvcmlnaW5hbENhbGxiYWNrID0gb3B0cy5jb21wbGV0ZSBhcyBKUXVlcnkuQWpheC5Db21wbGV0ZUNhbGxiYWNrPEVsZW1lbnQ+XG4gICAgb3B0cy5jb21wbGV0ZSA9IGZ1bmN0aW9uICh4aHI6IEpRdWVyeS5qcVhIUiwgc3RhdHVzOiBKUXVlcnkuQWpheC5UZXh0U3RhdHVzKSB7XG4gICAgICBpZiAodHlwZW9mIG9yaWdpbmFsQ2FsbGJhY2sgIT09ICd1bmRlZmluZWQnKSB7XG4gICAgICAgIChvcmlnaW5hbENhbGxiYWNrKS5jYWxsKHRoaXMsIHhociwgc3RhdHVzKVxuICAgICAgfVxuXG4gICAgICAvLyBQcm9jZXNzIHRoZSBuZXh0IGl0ZW0gaW4gdGhlIHF1ZXVlLCBpZiBhbnkuXG4gICAgICB0aGF0Ll9yZXF1ZXN0SW5Qcm9ncmVzcyA9IGZhbHNlXG4gICAgICB0aGF0LnByb2Nlc3NJdGVtKClcbiAgICB9O1xuXG4gICAgLy8gUHJvY2VzcyBjdXJyZW50IGl0ZW0uXG4gICAgJC5hamF4KG9wdHMpO1xuICB9XG5cbn1cbiIsICJpbXBvcnQgKiBhcyBkYXRldGltZSBmcm9tIFwiLi9kYXRldGltZS5qc1wiXG5pbXBvcnQgKiBhcyBtb2RlbHMgZnJvbSBcIi4vbW9kZWxzLmpzXCJcbmltcG9ydCAqIGFzIGZsYXNoIGZyb20gXCIuL2ZsYXNoLmpzXCJcbmltcG9ydCAqIGFzIHV0aWxzIGZyb20gXCIuL3V0aWxzLmpzXCJcbmltcG9ydCB7dHJhbnNsYXRlIGFzIHR9IGZyb20gXCIuL2kxOG4uanNcIlxuaW1wb3J0IHtSZXF1ZXN0UXVldWUsIGdldFJlcXVlc3RFcnJvck1lc3NhZ2V9IGZyb20gXCIuL3JlcXVlc3QuanNcIlxuaW1wb3J0IHtUZW1wb3JhcnlTdG9yYWdlfSBmcm9tIFwiLi9zdG9yYWdlLmpzXCJcbmltcG9ydCB7VGltZUVudHJ5QWN0aXZpdHl9IGZyb20gXCIuL21vZGVscy5qc1wiXG5cbmludGVyZmFjZSBHZXRMYXN0RXhwb3J0RGF0ZUNhbGxiYWNrIHtcbiAgKGRhdGU6IGRhdGV0aW1lLkRhdGVUaW1lIHwgbnVsbCk6IHZvaWRcbn1cblxuaW50ZXJmYWNlIEdldFRpbWVFbnRyaWVzUGFyYW1zIHtcbiAgZnJvbTogZGF0ZXRpbWUuRGF0ZVRpbWVcbiAgdGlsbDogZGF0ZXRpbWUuRGF0ZVRpbWVcbn1cblxuaW50ZXJmYWNlIEdldFRpbWVFbnRyaWVzUmVzcG9uc2Uge1xuICB0aW1lX2VudHJpZXM6IG1vZGVscy5UaW1lRW50cnlbXVxufVxuXG5pbnRlcmZhY2UgR2V0VGltZUVudHJpZXNDYWxsYmFjayB7XG4gIChlbnRyaWVzOiBtb2RlbHMuVGltZUVudHJ5W10gfCBudWxsKTogdm9pZFxufVxuXG5pbnRlcmZhY2UgR2V0VGltZUVudHJ5QWN0aXZpdGllc1Jlc3BvbnNlIHtcbiAgdGltZV9lbnRyeV9hY3Rpdml0aWVzOiBtb2RlbHMuVGltZUVudHJ5QWN0aXZpdHlbXVxufVxuXG5pbnRlcmZhY2UgR2V0VGltZUVudHJ5QWN0aXZpdGllc0NhbGxiYWNrIHtcbiAgKGFjdGl2aXRpZXM6IFRpbWVFbnRyeUFjdGl2aXR5W10gfCBudWxsKTogdm9pZFxufVxuXG5pbnRlcmZhY2UgR2V0VG9nZ2xUaW1lRW50cmllc1BhcmFtcyB7XG4gIGZyb206IGRhdGV0aW1lLkRhdGVUaW1lXG4gIHRpbGw6IGRhdGV0aW1lLkRhdGVUaW1lXG4gIHdvcmtzcGFjZUlkOiBudW1iZXIgfCBudWxsXG59XG5cbmludGVyZmFjZSBHZXRUb2dnbFRpbWVFbnRyaWVzQ2FsbGJhY2sge1xuICAoZW50cmllczogbW9kZWxzLktleWVkVG9nZ2xUaW1lRW50cnlDb2xsZWN0aW9uKTogdm9pZFxufVxuXG5pbnRlcmZhY2UgR2V0VG9nZ2xXb3Jrc3BhY2VzQ2FsbGJhY2sge1xuICAod29ya3NwYWNlczogbW9kZWxzLlRvZ2dsV29ya3NwYWNlW10gfCBudWxsKTogdm9pZFxufVxuXG5pbnRlcmZhY2UgUG9zdFRpbWVFbnRyeVBhcmFtcyB7XG4gIHRpbWVfZW50cnk6IHtcbiAgICBzcGVudF9vbjogc3RyaW5nXG4gICAgaXNzdWVfaWQ6IG51bWJlclxuICAgIGNvbW1lbnRzOiBzdHJpbmdcbiAgICBhY3Rpdml0eV9pZDogbnVtYmVyIHwgbnVsbFxuICAgIGhvdXJzOiBzdHJpbmdcbiAgfSxcbiAgdG9nZ2xfaWRzOiBudW1iZXJbXVxufVxuXG5pbnRlcmZhY2UgUG9zdFRpbWVFbnRyeUNhbGxiYWNrIHtcbiAgKGVycm9yczogc3RyaW5nW10pOiB2b2lkXG59XG5cbi8qKlxuICogU2VuZHMgcmVxdWVzdHMgdG8gUmVkbWluZSBBUEkgZW5kcG9pbnRzLlxuICovXG5leHBvcnQgY2xhc3MgUmVkbWluZUFQSVNlcnZpY2Uge1xuICByZWFkb25seSBfYXBpS2V5OiBzdHJpbmdcbiAgcmVhZG9ubHkgX2Jhc2VVcmw6IHN0cmluZ1xuICByZWFkb25seSBfY2FjaGU6IFRlbXBvcmFyeVN0b3JhZ2VcbiAgcHVibGljIHJlcXVlc3RRdWV1ZTogUmVxdWVzdFF1ZXVlXG5cbiAgY29uc3RydWN0b3IoYXBpS2V5OiBzdHJpbmcpIHtcbiAgICB0aGlzLl9iYXNlVXJsID0gd2luZG93LmxvY2F0aW9uLm9yaWdpblxuICAgIHRoaXMuX2FwaUtleSA9IGFwaUtleVxuICAgIHRoaXMuX2NhY2hlID0gbmV3IFRlbXBvcmFyeVN0b3JhZ2UoKVxuICAgIHRoaXMucmVxdWVzdFF1ZXVlID0gbmV3IFJlcXVlc3RRdWV1ZSgpXG4gIH1cblxuICAvKipcbiAgICogU2VuZHMgYW4gQUpBWCByZXF1ZXN0IHRvIFJlZG1pbmUgd2l0aCB0aGUgZ2l2ZW4gb3B0aW9ucy5cbiAgICpcbiAgICogQXV0b21hdGljYWxseSBpbmplY3RzIGF1dGggaGVhZGVycy5cbiAgICpcbiAgICogQHBhcmFtIG9wdHNcbiAgICogICBSZXF1ZXN0IG9wdGlvbnMuXG4gICAqL1xuICByZXF1ZXN0KG9wdHM6IEpRdWVyeS5BamF4U2V0dGluZ3MpOiB2b2lkIHtcbiAgICBpZiAoIW9wdHMudXJsKSB0aHJvdyAnTWlzc2luZyByZXF1aXJlZCBwYXJhbWV0ZXI6IHVybCdcblxuICAgIGlmIChvcHRzLnVybC5tYXRjaCgvXlxcLy8pKSB7XG4gICAgICBvcHRzLnVybCA9IHRoaXMuX2Jhc2VVcmwgKyBvcHRzLnVybFxuICAgIH1cblxuICAgIG9wdHMuaGVhZGVycyA9IG9wdHMuaGVhZGVycyB8fCB7fVxuICAgIG9wdHMuaGVhZGVyc1snWC1SZWRtaW5lLUFQSS1LZXknXSA9IHRoaXMuX2FwaUtleVxuICAgIG9wdHMudGltZW91dCA9IG9wdHMudGltZW91dCB8fCAzMDAwXG5cbiAgICB0aGlzLnJlcXVlc3RRdWV1ZS5hZGRJdGVtKG9wdHMpXG4gIH1cblxuICBoYW5kbGVSZXF1ZXN0U3VjY2VzczxUeXBlPih0eXBlOiBzdHJpbmcsIGRhdGE6IFR5cGUpOiB2b2lkIHtcbiAgICBjb25zb2xlLmRlYnVnKGBSZXF1ZXN0IHN1Y2NlZWRlZDogJHt0eXBlfWAsIGRhdGEpXG4gIH1cblxuICBoYW5kbGVSZXF1ZXN0RXJyb3IodHlwZTogc3RyaW5nLCB4aHI/OiBKUXVlcnkuanFYSFIpOiB2b2lkIHtcbiAgICBjb25zdCBtZXNzYWdlID0gZ2V0UmVxdWVzdEVycm9yTWVzc2FnZSh4aHIpXG4gICAgZmxhc2guZXJyb3IobWVzc2FnZSA/IHV0aWxzLmh0bWxFbnRpdHlFbmNvZGUobWVzc2FnZSkgOiB0KCd0MnIuZXJyb3IuYWpheF9sb2FkJykpXG4gICAgY29uc29sZS5lcnJvcihgUmVxdWVzdCBmYWlsZWQ6ICR7dHlwZX1gLCBtZXNzYWdlKVxuICB9XG5cbiAgLyoqXG4gICAqIEZldGNoZXMgUmVkbWluZSB0aW1lIGVudHJpZXMuXG4gICAqXG4gICAqIEBwYXJhbSB7b2JqZWN0fSBwYXJhbXNcbiAgICogICBRdWVyeSBwYXJhbWV0ZXJzLlxuICAgKiBAcGFyYW0ge2Z1bmN0aW9ufSBjYWxsYmFja1xuICAgKiAgIFJlY2VpdmVzIHRpbWUgZW50cmllcyBvciBudWxsLlxuICAgKi9cbiAgZ2V0VGltZUVudHJpZXMocGFyYW1zOiBHZXRUaW1lRW50cmllc1BhcmFtcywgY2FsbGJhY2s6IEdldFRpbWVFbnRyaWVzQ2FsbGJhY2spOiB2b2lkIHtcbiAgICBjb25zdCB0aGF0ID0gdGhpc1xuICAgIHRoaXMucmVxdWVzdCh7XG4gICAgICBhc3luYzogdHJ1ZSxcbiAgICAgIG1ldGhvZDogJ2dldCcsXG4gICAgICB1cmw6ICcvdG9nZ2wycmVkbWluZS9yZWRtaW5lL3RpbWVfZW50cmllcycsXG4gICAgICBkYXRhOiB7XG4gICAgICAgIGZyb206IHBhcmFtcy5mcm9tLnRvSVNPU3RyaW5nKHRydWUpLFxuICAgICAgICB0aWxsOiBwYXJhbXMudGlsbC50b0lTT1N0cmluZyh0cnVlKVxuICAgICAgfSxcbiAgICAgIHN1Y2Nlc3M6IGZ1bmN0aW9uIChkYXRhOiBHZXRUaW1lRW50cmllc1Jlc3BvbnNlKSB7XG4gICAgICAgIGlmICh0eXBlb2YgZGF0YS50aW1lX2VudHJpZXMgPT09ICd1bmRlZmluZWQnKSB7XG4gICAgICAgICAgdGhhdC5oYW5kbGVSZXF1ZXN0RXJyb3IoJ1JlZG1pbmUgdGltZSBlbnRyaWVzJylcbiAgICAgICAgICBjYWxsYmFjayhudWxsKVxuICAgICAgICAgIHJldHVyblxuICAgICAgICB9XG5cbiAgICAgICAgdGhhdC5oYW5kbGVSZXF1ZXN0U3VjY2VzcygnUmVkbWluZSB0aW1lIGVudHJpZXMnLCBkYXRhKVxuXG4gICAgICAgIGNvbnN0IHRpbWVfZW50cmllczogbW9kZWxzLlRpbWVFbnRyeVtdID0gZGF0YS50aW1lX2VudHJpZXMubWFwKChlbnRyeTogbW9kZWxzLlRpbWVFbnRyeSkgPT4ge1xuICAgICAgICAgIGVudHJ5LmR1cmF0aW9uID0gbmV3IGRhdGV0aW1lLkR1cmF0aW9uKFxuICAgICAgICAgICAgTWF0aC5mbG9vcihwYXJzZUZsb2F0KGVudHJ5LmhvdXJzKSAqIDM2MDApXG4gICAgICAgICAgKVxuICAgICAgICAgIHJldHVybiBlbnRyeVxuICAgICAgICB9KVxuXG4gICAgICAgIGNhbGxiYWNrKHRpbWVfZW50cmllcyk7XG4gICAgICB9LFxuICAgICAgZXJyb3I6ICh4aHI6IEpRdWVyeS5qcVhIUikgPT4ge1xuICAgICAgICB0aGF0LmhhbmRsZVJlcXVlc3RFcnJvcignUmVkbWluZSB0aW1lIGVudHJpZXMnLCB4aHIpXG4gICAgICAgIGNhbGxiYWNrKG51bGwpXG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICAvKipcbiAgICogRmV0Y2hlcyBhbmQgY2FjaGVzIHRpbWUgZW50cnkgYWN0aXZpdGllcy5cbiAgICpcbiAgICogQHBhcmFtIGNhbGxiYWNrXG4gICAqICAgZnVuY3Rpb24gKGFjdGl2aXRpZXMsIG51bGwpIHt9XG4gICAqL1xuICBnZXRUaW1lRW50cnlBY3Rpdml0aWVzKGNhbGxiYWNrOiBHZXRUaW1lRW50cnlBY3Rpdml0aWVzQ2FsbGJhY2spOiB2b2lkIHtcbiAgICBjb25zdCBhY3Rpdml0aWVzOiBUaW1lRW50cnlBY3Rpdml0eVtdID0gdGhpcy5fY2FjaGUuZ2V0KCdyZWRtaW5lLmFjdGl2aXRpZXMnKVxuICAgIGlmIChhY3Rpdml0aWVzKSB7XG4gICAgICBjYWxsYmFjayhhY3Rpdml0aWVzKVxuICAgICAgcmV0dXJuXG4gICAgfVxuXG4gICAgY29uc3QgdGhhdCA9IHRoaXNcbiAgICB0aGlzLnJlcXVlc3Qoe1xuICAgICAgdXJsOiAnL2VudW1lcmF0aW9ucy90aW1lX2VudHJ5X2FjdGl2aXRpZXMuanNvbicsXG4gICAgICBzdWNjZXNzOiAoZGF0YTogR2V0VGltZUVudHJ5QWN0aXZpdGllc1Jlc3BvbnNlKSA9PiB7XG4gICAgICAgIHRoYXQuaGFuZGxlUmVxdWVzdFN1Y2Nlc3MoJ1RpbWUgZW50cnkgYWN0aXZpdGllcycsIGRhdGEpXG4gICAgICAgIHRoYXQuX2NhY2hlLnNldCgncmVkbWluZS5hY3Rpdml0aWVzJywgZGF0YS50aW1lX2VudHJ5X2FjdGl2aXRpZXMpXG4gICAgICAgIGNhbGxiYWNrKGRhdGEudGltZV9lbnRyeV9hY3Rpdml0aWVzKVxuICAgICAgfSxcbiAgICAgIGVycm9yOiAoeGhyOiBKUXVlcnkuanFYSFIpID0+IHtcbiAgICAgICAgdGhhdC5oYW5kbGVSZXF1ZXN0RXJyb3IoJ1RpbWUgZW50cnkgYWN0aXZpdGllcycsIHhocilcbiAgICAgICAgY2FsbGJhY2sobnVsbClcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIC8qKlxuICAgKiBGZXRjaGVzIHRoZSBsYXN0IGRhdGUgb24gd2hpY2ggdGltZSBlbnRyaWVzIHdlcmUgZm91bmQgZm9yIHRoZSBjdXJyZW50IHVzZXIuXG4gICAqXG4gICAqIFRpbWUgZW50cmllcyBmb3IgZnV0dXJlIGRhdGVzIGFyZSBpZ25vcmVkLlxuICAgKlxuICAgKiBAcGFyYW0ge0dldExhc3RFeHBvcnREYXRlQ2FsbGJhY2t9IGNhbGxiYWNrXG4gICAqICAgUmVjZWl2ZXMgYSBEYXRlIG9iamVjdCBvciBudWxsLlxuICAgKi9cbiAgZ2V0TGFzdEltcG9ydERhdGUoY2FsbGJhY2s6IEdldExhc3RFeHBvcnREYXRlQ2FsbGJhY2spOiB2b2lkIHtcbiAgICBjb25zdCBvcHRzOiBKUXVlcnkuQWpheFNldHRpbmdzID0ge31cbiAgICBvcHRzLnVybCA9ICcvdGltZV9lbnRyaWVzLmpzb24nXG4gICAgb3B0cy5kYXRhID0ge1xuICAgICAgdXNlcl9pZDogJ21lJyxcbiAgICAgIGxpbWl0OiAxLFxuICAgICAgLy8gSWdub3JlIGVudHJpZXMgbWFkZSBpbiB0aGUgZnV0dXJlLlxuICAgICAgdG86IChuZXcgZGF0ZXRpbWUuRGF0ZVRpbWUoKSkudG9IVE1MRGF0ZVN0cmluZygpXG4gICAgfVxuXG4gICAgY29uc3QgdGhhdCA9IHRoaXNcbiAgICBvcHRzLnN1Y2Nlc3MgPSAoZGF0YTogR2V0VGltZUVudHJpZXNSZXNwb25zZSkgPT4ge1xuICAgICAgdGhpcy5oYW5kbGVSZXF1ZXN0U3VjY2VzcygnTGFzdCBpbXBvcnQgZGF0ZScsIGRhdGEpXG4gICAgICBpZiAoZGF0YS50aW1lX2VudHJpZXMubGVuZ3RoID09PSAwKSB7XG4gICAgICAgIGNhbGxiYWNrKG51bGwpXG4gICAgICAgIHJldHVyblxuICAgICAgfVxuXG4gICAgICBjb25zdCBsYXN0VGltZUVudHJ5ID0gZGF0YS50aW1lX2VudHJpZXMucG9wKCkgYXMgbW9kZWxzLlRpbWVFbnRyeVxuICAgICAgY29uc3QgbGFzdEltcG9ydERhdGUgPSBkYXRldGltZS5EYXRlVGltZS5mcm9tU3RyaW5nKGAke2xhc3RUaW1lRW50cnkuc3BlbnRfb259IDAwOjAwOjAwYClcbiAgICAgIGNhbGxiYWNrKGxhc3RJbXBvcnREYXRlKVxuICAgIH1cbiAgICBvcHRzLmVycm9yID0gKHhocjogSlF1ZXJ5LmpxWEhSKSA9PiB7XG4gICAgICB0aGF0LmhhbmRsZVJlcXVlc3RFcnJvcignTGFzdCBpbXBvcnQgZGF0ZScsIHhocilcbiAgICAgIGNhbGxiYWNrKG51bGwpXG4gICAgfVxuXG4gICAgdGhpcy5yZXF1ZXN0KG9wdHMpXG4gIH1cblxuICAvKipcbiAgICogRmV0Y2hlcyBUb2dnbCB0aW1lIGVudHJpZXMuXG4gICAqXG4gICAqIEBwYXJhbSB7b2JqZWN0fSBwYXJhbXNcbiAgICogICBRdWVyeSBwYXJhbWV0ZXJzLlxuICAgKiBAcGFyYW0ge2Z1bmN0aW9ufSBjYWxsYmFja1xuICAgKiAgIFJlY2VpdmVzIFRvZ2dsIHRpbWUgZW50cnkgZ3JvdXBzIG9yIG51bGwuXG4gICAqL1xuICBnZXRUb2dnbFRpbWVFbnRyaWVzKHBhcmFtczogR2V0VG9nZ2xUaW1lRW50cmllc1BhcmFtcywgY2FsbGJhY2s6IEdldFRvZ2dsVGltZUVudHJpZXNDYWxsYmFjayk6IHZvaWQge1xuICAgIGNvbnN0IGRhdGEgPSB7XG4gICAgICBmcm9tOiBwYXJhbXMuZnJvbS50b0lTT1N0cmluZygpLFxuICAgICAgdGlsbDogcGFyYW1zLnRpbGwudG9JU09TdHJpbmcoKSxcbiAgICAgIHdvcmtzcGFjZV9pZDogcGFyYW1zLndvcmtzcGFjZUlkIHx8IG51bGxcbiAgICB9XG5cbiAgICB0aGlzLnJlcXVlc3Qoe1xuICAgICAgdXJsOiAnL3RvZ2dsMnJlZG1pbmUvdG9nZ2wvdGltZV9lbnRyaWVzJyxcbiAgICAgIGRhdGE6IGRhdGEsXG4gICAgICBzdWNjZXNzOiAodGltZV9lbnRyaWVzOiBtb2RlbHMuS2V5ZWRUb2dnbFRpbWVFbnRyeUNvbGxlY3Rpb24pID0+IHtcbiAgICAgICAgdGhpcy5oYW5kbGVSZXF1ZXN0U3VjY2VzcygnVG9nZ2wgdGltZSBlbnRyaWVzJywgdGltZV9lbnRyaWVzKVxuICAgICAgICBjYWxsYmFjayh0aW1lX2VudHJpZXMpXG4gICAgICB9LFxuICAgICAgZXJyb3I6ICh4aHI6IEpRdWVyeS5qcVhIUikgPT4ge1xuICAgICAgICB0aGlzLmhhbmRsZVJlcXVlc3RFcnJvcignVG9nZ2wgdGltZSBlbnRyaWVzJywgeGhyKVxuICAgICAgICBjYWxsYmFjayh7fSlcbiAgICAgIH1cbiAgICB9KVxuICB9XG5cbiAgLyoqXG4gICAqIEZldGNoZXMgYW5kIGNhY2hlcyBUb2dnbCB3b3Jrc3BhY2VzLlxuICAgKlxuICAgKiBAcGFyYW0ge2Z1bmN0aW9ufSBjYWxsYmFja1xuICAgKiAgIFJlY2VpdmVzIHdvcmtzcGFjZXMgb3IgbnVsbC5cbiAgICovXG4gIGdldFRvZ2dsV29ya3NwYWNlcyhjYWxsYmFjazogR2V0VG9nZ2xXb3Jrc3BhY2VzQ2FsbGJhY2spOiB2b2lkIHtcbiAgICBjb25zdCB3b3Jrc3BhY2VzID0gdGhpcy5fY2FjaGUuZ2V0KCd0b2dnbC53b3Jrc3BhY2VzJylcbiAgICBpZiAod29ya3NwYWNlcykge1xuICAgICAgY2FsbGJhY2sod29ya3NwYWNlcylcbiAgICAgIHJldHVyblxuICAgIH1cblxuICAgIGNvbnN0IHRoYXQgPSB0aGlzXG4gICAgdGhpcy5yZXF1ZXN0KHtcbiAgICAgIHVybDogJy90b2dnbDJyZWRtaW5lL3RvZ2dsL3dvcmtzcGFjZXMnLFxuICAgICAgc3VjY2VzczogKHdvcmtzcGFjZXM6IG1vZGVscy5Ub2dnbFdvcmtzcGFjZVtdKSA9PiB7XG4gICAgICAgIHRoYXQuaGFuZGxlUmVxdWVzdFN1Y2Nlc3MoJ1RvZ2dsIHdvcmtzcGFjZXMnLCB3b3Jrc3BhY2VzKVxuICAgICAgICB0aGF0Ll9jYWNoZS5zZXQoJ3RvZ2dsLndvcmtzcGFjZXMnLCB3b3Jrc3BhY2VzKVxuICAgICAgICBjYWxsYmFjayh3b3Jrc3BhY2VzKVxuICAgICAgfSxcbiAgICAgIGVycm9yOiAoeGhyOiBKUXVlcnkuanFYSFIpID0+IHtcbiAgICAgICAgdGhhdC5oYW5kbGVSZXF1ZXN0RXJyb3IoJ1RvZ2dsIHdvcmtzcGFjZXMnLCB4aHIpXG4gICAgICAgIGNhbGxiYWNrKG51bGwpXG4gICAgICB9XG4gICAgfSlcbiAgfVxuXG4gIC8qKlxuICAgKiBBdHRlbXB0cyB0byBjcmVhdGUgYSBUaW1lIEVudHJ5IG9uIFJlZG1pbmUuXG4gICAqXG4gICAqIEBwYXJhbSB7UG9zdFRpbWVFbnRyeVBhcmFtc30gcGFyYW1zXG4gICAqICAgVGltZSBlbnRyeSBkYXRhLlxuICAgKiBAcGFyYW0ge1Bvc3RUaW1lRW50cnlDYWxsYmFja30gY2FsbGJhY2tcbiAgICogICBSZWNlaXZlcyBhbiBhcnJheSBvZiBlcnJvciBtZXNzYWdlcywgd2hpY2ggaXMgZW1wdHkgb24gc3VjY2Vzcy5cbiAgICovXG4gIHBvc3RUaW1lRW50cnkocGFyYW1zOiBQb3N0VGltZUVudHJ5UGFyYW1zLCBjYWxsYmFjazogUG9zdFRpbWVFbnRyeUNhbGxiYWNrKTogdm9pZCB7XG4gICAgY29uc3QgdGhhdCA9IHRoaXNcbiAgICB0aGlzLnJlcXVlc3Qoe1xuICAgICAgYXN5bmM6IHRydWUsXG4gICAgICB1cmw6ICcvdG9nZ2wycmVkbWluZS9pbXBvcnQnLFxuICAgICAgbWV0aG9kOiAncG9zdCcsXG4gICAgICBkYXRhOiBKU09OLnN0cmluZ2lmeShwYXJhbXMpLFxuICAgICAgY29udGVudFR5cGU6ICdhcHBsaWNhdGlvbi9qc29uJyxcbiAgICAgIHN1Y2Nlc3M6IChkYXRhOiBzdHJpbmdbXSkgPT4ge1xuICAgICAgICB0aGF0LmhhbmRsZVJlcXVlc3RTdWNjZXNzKCdUaW1lIGVudHJ5IGltcG9ydCcsIGRhdGEpXG4gICAgICAgIGNhbGxiYWNrKFtdKVxuICAgICAgfSxcbiAgICAgIGVycm9yOiBmdW5jdGlvbih4aHI6IEpRdWVyeS5qcVhIUikge1xuICAgICAgICB0aGF0LmhhbmRsZVJlcXVlc3RFcnJvcignVGltZSBlbnRyeSBpbXBvcnQnLCB4aHIpXG4gICAgICAgIGxldCBlcnJvcnM6IHN0cmluZ1tdXG5cbiAgICAgICAgdHJ5IHtcbiAgICAgICAgICBjb25zdCBvUmVzcG9uc2UgPSBKU09OLnBhcnNlKHhoci5yZXNwb25zZVRleHQpXG4gICAgICAgICAgZXJyb3JzID0gKHR5cGVvZiBvUmVzcG9uc2UuZXJyb3JzID09PSAndW5kZWZpbmVkJykgPyBbJ1Vua25vd24gZXJyb3InXSA6IG9SZXNwb25zZS5lcnJvcnNcbiAgICAgICAgfSBjYXRjaCAoZSkge1xuICAgICAgICAgIGVycm9ycyA9IFsnVGhlIHNlcnZlciByZXR1cm5lZCBhbiB1bmV4cGVjdGVkIHJlc3BvbnNlJ11cbiAgICAgICAgfVxuXG4gICAgICAgIGNhbGxiYWNrKGVycm9ycylcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG59XG4iLCAiaW1wb3J0ICogYXMgbW9kZWxzIGZyb20gXCIuL21vZGVscy5qc1wiXG5pbXBvcnQgKiBhcyBkYXRldGltZSBmcm9tIFwiLi9kYXRldGltZS5qc1wiXG5pbXBvcnQge1JlZG1pbmVBUElTZXJ2aWNlfSBmcm9tIFwiLi9zZXJ2aWNlcy5qc1wiO1xuXG5kZWNsYXJlIGNvbnN0IFQyUl9SRURNSU5FX0FQSV9LRVk6IHN0cmluZztcblxuLy8gUmVkbWluZSBzZXJ2aWNlLlxuY29uc3QgcmVkbWluZVNlcnZpY2UgPSBuZXcgUmVkbWluZUFQSVNlcnZpY2UoVDJSX1JFRE1JTkVfQVBJX0tFWSlcblxuaW50ZXJmYWNlIERyb3Bkb3duT3B0aW9uIHtcbiAgaWQ6IG51bWJlciB8IHN0cmluZyxcbiAgbmFtZTogc3RyaW5nXG59XG5cbmludGVyZmFjZSBEcm9wZG93bk9wdGlvbkRpY3Rpb25hcnkge1xuICBbaW5kZXg6c3RyaW5nXTogc3RyaW5nXG59XG5cbmZ1bmN0aW9uIGJ1aWxkRHJvcGRvd25Gcm9tRGljdGlvbmFyeShkYXRhOiB7XG4gIG9wdGlvbnM6IERyb3Bkb3duT3B0aW9uRGljdGlvbmFyeSxcbiAgYXR0cmlidXRlcz86IHsgW2luZGV4OnN0cmluZ106IHN0cmluZyB9XG4gIHBsYWNlaG9sZGVyPzogc3RyaW5nXG59KTogSlF1ZXJ5PEhUTUxFbGVtZW50PiB7XG4gIGNvbnN0ICRlbCA9ICQoJzxzZWxlY3QgLz4nKVxuICBjb25zdCBwbGFjZWhvbGRlciA9IGRhdGEucGxhY2Vob2xkZXIgfHwgbnVsbFxuICBjb25zdCBhdHRyaWJ1dGVzID0gZGF0YS5hdHRyaWJ1dGVzIHx8IG51bGxcblxuICBpZiAocGxhY2Vob2xkZXIpIHtcbiAgICAkZWwuYXBwZW5kKGA8b3B0aW9uIHZhbHVlPVwiXCI+JHtwbGFjZWhvbGRlcn08L29wdGlvbj5gKVxuICB9XG5cbiAgaWYgKGF0dHJpYnV0ZXMpIHtcbiAgICAkZWwuYXR0cihhdHRyaWJ1dGVzKVxuICB9XG5cbiAgZm9yIChjb25zdCB2YWx1ZSBpbiBkYXRhLm9wdGlvbnMpIHtcbiAgICBjb25zdCBsYWJlbCA9IGRhdGEub3B0aW9uc1t2YWx1ZV1cbiAgICAkZWwuYXBwZW5kKGA8b3B0aW9uIHZhbHVlPVwiJHt2YWx1ZX1cIj4ke2xhYmVsfTwvb3B0aW9uPmApXG4gIH1cblxuICByZXR1cm4gJGVsXG59XG5cbmZ1bmN0aW9uIGJ1aWxkRHJvcGRvd25Gcm9tUmVjb3JkcyhkYXRhOiB7XG4gIHJlY29yZHM6IERyb3Bkb3duT3B0aW9uW10sXG4gIGF0dHJpYnV0ZXM/OiB7IFtpbmRleDpzdHJpbmddOiBzdHJpbmcgfSxcbiAgcGxhY2Vob2xkZXI/OiBzdHJpbmdcbn0pIHtcbiAgY29uc3Qgb3B0aW9ucyA9IHt9IGFzIERyb3Bkb3duT3B0aW9uRGljdGlvbmFyeVxuICBmb3IgKGNvbnN0IHJlY29yZCBvZiBkYXRhLnJlY29yZHMpIHtcbiAgICBvcHRpb25zW3JlY29yZC5pZC50b1N0cmluZygpXSA9IHJlY29yZC5uYW1lXG4gIH1cblxuICByZXR1cm4gYnVpbGREcm9wZG93bkZyb21EaWN0aW9uYXJ5KHtcbiAgICBvcHRpb25zOiBvcHRpb25zLFxuICAgIGF0dHJpYnV0ZXM6IGRhdGEuYXR0cmlidXRlcyxcbiAgICBwbGFjZWhvbGRlcjogZGF0YS5wbGFjZWhvbGRlclxuICB9KVxufVxuXG5pbnRlcmZhY2UgV2lkZ2V0SW5pdENhbGxiYWNrIHtcbiAgKGVsOiBIVE1MRWxlbWVudCB8IEhUTUxJbnB1dEVsZW1lbnQpOiB2b2lkXG59XG5cbi8qKlxuICogSW5pdGlhbGl6ZXMgYWxsIHdpZGdldHMgaW4gdGhlIGdpdmVuIGVsZW1lbnQuXG4gKlxuICogQHBhcmFtIHtIVE1MRWxlbWVudH0gZWxcbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGluaXRpYWxpemUoZWwgPSBkb2N1bWVudC5ib2R5KTogdm9pZCB7XG4gICQoZWwpLmZpbmQoJ1tkYXRhLXQyci13aWRnZXRdJylcbiAgICAuZWFjaChmdW5jdGlvbiAoKSB7XG4gICAgICBjb25zdCB3aWRnZXRMaXN0ID0gdGhpcy5nZXRBdHRyaWJ1dGUoJ2RhdGEtdDJyLXdpZGdldCcpXG4gICAgICBpZiAoIXdpZGdldExpc3QpIHJldHVyblxuXG4gICAgICBmb3IgKGNvbnN0IHdpZGdldCBvZiB3aWRnZXRMaXN0LnNwbGl0KCcgJykpIHtcbiAgICAgICAgLy8gSW5pdGlhbGl6ZSBvbmUgd2lkZ2V0IG9ubHkgb25jZSBwZXIgZWxlbWVudC5cbiAgICAgICAgY29uc3QgZmxhZyA9IGBXaWRnZXQke3dpZGdldH1SZWFkeWBcbiAgICAgICAgaWYgKHRoaXMuZGF0YXNldFtmbGFnXSA9PSAndHJ1ZScpIHtcbiAgICAgICAgICBjb250aW51ZVxuICAgICAgICB9XG5cblxuICAgICAgICBsZXQgaW5pdGlhbGl6ZXI6IFdpZGdldEluaXRDYWxsYmFja1xuICAgICAgICBzd2l0Y2ggKHdpZGdldCkge1xuICAgICAgICAgIGNhc2UgJ1Rvb2x0aXAnOlxuICAgICAgICAgICAgaW5pdGlhbGl6ZXIgPSBpbml0VG9vbHRpcFxuICAgICAgICAgICAgYnJlYWtcblxuICAgICAgICAgIGNhc2UgJ1RvZ2dsUm93JzpcbiAgICAgICAgICAgIGluaXRpYWxpemVyID0gaW5pdFRvZ2dsUm93XG4gICAgICAgICAgICBicmVha1xuXG4gICAgICAgICAgY2FzZSAnRHVyYXRpb25JbnB1dCc6XG4gICAgICAgICAgICBpbml0aWFsaXplciA9IGluaXREdXJhdGlvbklucHV0XG4gICAgICAgICAgICBicmVha1xuXG4gICAgICAgICAgY2FzZSAnRHVyYXRpb25Sb3VuZGluZ01ldGhvZERyb3Bkb3duJzpcbiAgICAgICAgICAgIGluaXRpYWxpemVyID0gaW5pdER1cmF0aW9uUm91bmRpbmdNZXRob2REcm9wZG93blxuICAgICAgICAgICAgYnJlYWtcblxuICAgICAgICAgIGNhc2UgJ1JlZG1pbmVBY3Rpdml0eURyb3Bkb3duJzpcbiAgICAgICAgICAgIGluaXRpYWxpemVyID0gaW5pdFJlZG1pbmVBY3Rpdml0eURyb3Bkb3duXG4gICAgICAgICAgICBicmVha1xuXG4gICAgICAgICAgY2FzZSAnVG9nZ2xXb3Jrc3BhY2VEcm9wZG93bic6XG4gICAgICAgICAgICBpbml0aWFsaXplciA9IGluaXRUb2dnbFdvcmtzcGFjZURyb3Bkb3duXG4gICAgICAgICAgICBicmVha1xuXG4gICAgICAgICAgZGVmYXVsdDpcbiAgICAgICAgICAgIHRocm93IGBVbnJlY29nbml6ZWQgd2lkZ2V0OiAke3dpZGdldH1gXG4gICAgICAgIH1cblxuICAgICAgICB0aGlzLmRhdGFzZXRbZmxhZ10gPSAndHJ1ZSdcbiAgICAgICAgdGhpcy5jbGFzc0xpc3QuYWRkKGB0MnItd2lkZ2V0LSR7d2lkZ2V0fWApXG4gICAgICAgIGluaXRpYWxpemVyKHRoaXMpXG4gICAgICB9XG4gICAgfSk7XG59XG5cbmZ1bmN0aW9uIGluaXRUb29sdGlwKGVsOiBIVE1MRWxlbWVudCk6IHZvaWQge1xuICAkKGVsKS50b29sdGlwKCk7XG59XG5cbmZ1bmN0aW9uIGluaXRUb2dnbFJvdyhlbDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgY29uc3QgJGVsID0gJChlbCk7XG5cbiAgLy8gSWYgY2hlY2tib3ggY2hhbmdlcywgdXBkYXRlIHRvdGFscy5cbiAgJGVsLmZpbmQoJy5jYi1pbXBvcnQnKVxuICAgIC5vbignY2hhbmdlJywgZnVuY3Rpb24gKCkge1xuICAgICAgY29uc3QgJGNoZWNrYm94ID0gJCh0aGlzKTtcbiAgICAgIGNvbnN0ICR0ciA9ICRjaGVja2JveC5jbG9zZXN0KCd0cicpO1xuXG4gICAgICAvLyBJZiB0aGUgcm93IGlzIG1hcmtlZCBmb3IgaW1wb3J0LCBtYWtlIGZpZWxkcyByZXF1aXJlZC5cbiAgICAgIGlmICgkY2hlY2tib3guaXMoJzpjaGVja2VkJykpIHtcbiAgICAgICAgJHRyLmZpbmQoJzppbnB1dCcpXG4gICAgICAgICAgLm5vdCgnLmNiLWltcG9ydCcpXG4gICAgICAgICAgLnJlbW92ZUF0dHIoJ2Rpc2FibGVkJylcbiAgICAgICAgICAuYXR0cigncmVxdWlyZWQnLCAncmVxdWlyZWQnKTtcbiAgICAgIH1cbiAgICAgIC8vIE90aGVyd2lzZSwgdGhlIGZpZWxkcyBhcmUgZGlzYWJsZWQuXG4gICAgICBlbHNlIHtcbiAgICAgICAgJHRyLmZpbmQoJzppbnB1dCcpXG4gICAgICAgICAgLm5vdCgnLmNiLWltcG9ydCcpXG4gICAgICAgICAgLnJlbW92ZUF0dHIoJ3JlcXVpcmVkJylcbiAgICAgICAgICAuYXR0cignZGlzYWJsZWQnLCAnZGlzYWJsZWQnKVxuICAgICAgfVxuICAgIH0pXG4gICAgLnRyaWdnZXIoJ2NoYW5nZScpXG5cbiAgJGVsLmZpbmQoJzppbnB1dCcpLnRvb2x0aXAoKVxufVxuXG5mdW5jdGlvbiBpbml0RHVyYXRpb25JbnB1dChlbDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgY29uc3QgaW5wdXQgPSBlbCBhcyBIVE1MSW5wdXRFbGVtZW50XG4gIGNvbnN0ICRlbCA9ICQoZWwpO1xuXG4gICRlbFxuICAgIC5vbignaW5wdXQnLCBmdW5jdGlvbigpIHtcbiAgICAgIGNvbnN0IHZhbCA9ICRlbC52YWwoKSBhcyBzdHJpbmdcbiAgICAgIHRyeSB7XG4gICAgICAgIC8vIElmIGEgZHVyYXRpb24gb2JqZWN0IGNvdWxkIGJlIGNyZWF0ZWQsIHRoZW4gdGhlIHRpbWUgaXMgdmFsaWQuXG4gICAgICAgIG5ldyBkYXRldGltZS5EdXJhdGlvbih2YWwpXG4gICAgICAgIGlucHV0LnNldEN1c3RvbVZhbGlkaXR5KCcnKVxuICAgICAgfSBjYXRjaCAoZSkge1xuICAgICAgICBpZiAoZSBpbnN0YW5jZW9mIEVycm9yKSB7XG4gICAgICAgICAgaW5wdXQuc2V0Q3VzdG9tVmFsaWRpdHkoZS50b1N0cmluZygpKVxuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIHRocm93IGVcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH0pXG4gICAgLy8gVXBkYXRlIHRvdGFscyBhcyB0aGUgdXNlciB1cGRhdGVzIGhvdXJzLlxuICAgIC5vbigna2V5dXAnLCBmdW5jdGlvbiAoZSkge1xuICAgICAgY29uc3QgJGlucHV0ID0gJCh0aGlzKVxuICAgICAgY29uc3QgZHVyID0gbmV3IGRhdGV0aW1lLkR1cmF0aW9uKClcblxuICAgICAgLy8gRGV0ZWN0IGN1cnJlbnQgZHVyYXRpb24uXG4gICAgICB0cnkge1xuICAgICAgICBkdXIuc2V0SEhNTSgoJGlucHV0LnZhbCgpIGFzIHN0cmluZykpO1xuICAgICAgfSBjYXRjaChlKSB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cblxuICAgICAgLy8gUm91bmQgdG8gdGhlIG5lYXJlc3QgNSBtaW51dGVzIG9yIDE1IG1pbnV0ZXMuXG4gICAgICBjb25zdCBtbSA9IGR1ci5taW51dGVzICUgNjBcbiAgICAgIGNvbnN0IHN0ZXAgPSBlLnNoaWZ0S2V5ID8gMTUgOiA1XG4gICAgICBsZXQgZGVsdGEgPSAwXG5cbiAgICAgIC8vIE9uIFwiVXBcIiBwcmVzcy5cbiAgICAgIGlmIChlLmtleSA9PT0gJ0Fycm93VXAnKSB7XG4gICAgICAgIGRlbHRhID0gc3RlcCAtIChtbSAlIHN0ZXApO1xuICAgICAgICBkdXIuYWRkKG5ldyBkYXRldGltZS5EdXJhdGlvbihkZWx0YSAqIDYwKSk7XG4gICAgICB9XG4gICAgICAvLyBPbiBcIkRvd25cIiBwcmVzcy5cbiAgICAgIGVsc2UgaWYgKGUua2V5ID09PSAnQXJyb3dEb3duJykge1xuICAgICAgICBkZWx0YSA9IChtbSAlIHN0ZXApIHx8IHN0ZXA7XG4gICAgICAgIGR1ci5zdWIobmV3IGRhdGV0aW1lLkR1cmF0aW9uKGRlbHRhICogNjApKTtcbiAgICAgIH1cbiAgICAgIC8vIERvIG5vdGhpbmcuXG4gICAgICBlbHNlIHtcbiAgICAgICAgcmV0dXJuXG4gICAgICB9XG5cbiAgICAgIC8vIFVwZGF0ZSB2YWx1ZSBpbiB0aGUgaW5wdXQgZmllbGQuXG4gICAgICAkKHRoaXMpLnZhbChkdXIuYXNISE1NKCkpLnRyaWdnZXIoJ2lucHV0JykudHJpZ2dlcignc2VsZWN0Jyk7XG4gICAgfSlcbiAgICAub24oJ2NoYW5nZScsIGZ1bmN0aW9uICgpIHtcbiAgICAgIGNvbnN0ICRpbnB1dCA9ICQodGhpcylcbiAgICAgIGNvbnN0IHZhbHVlID0gJGlucHV0LnZhbCgpXG4gICAgICBjb25zdCBkdXIgPSBuZXcgZGF0ZXRpbWUuRHVyYXRpb24oKVxuXG4gICAgICAvLyBEZXRlcm1pbmUgdGhlIHZpc2libGUgdmFsdWUuXG4gICAgICB0cnkge1xuICAgICAgICBkdXIuc2V0SEhNTSh2YWx1ZSBhcyBzdHJpbmcpXG4gICAgICB9IGNhdGNoKGUpIHtcbiAgICAgICAgY29uc29sZS5kZWJ1ZyhgQ291bGQgbm90IHVuZGVyc3RhbmQgdGltZTogJHt2YWx1ZX1gKVxuICAgICAgfVxuXG4gICAgICAvLyBVcGRhdGUgdGhlIHZpc2libGUgdmFsdWUgYW5kIHRoZSB0b3RhbHMuXG4gICAgICAkaW5wdXQudmFsKGR1ci5hc0hITU0oKSlcbiAgICB9KTtcbn1cblxuZnVuY3Rpb24gaW5pdER1cmF0aW9uUm91bmRpbmdNZXRob2REcm9wZG93bihlbDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgY29uc3QgJGVsID0gJChlbCk7XG5cbiAgLy8gUHJlcGFyZSByb3VuZGluZyBvcHRpb25zLlxuICBjb25zdCBvcHRpb25zOiBEcm9wZG93bk9wdGlvbkRpY3Rpb25hcnkgPSB7fVxuICBvcHRpb25zW2RhdGV0aW1lLkR1cmF0aW9uUm91bmRpbmdNZXRob2QuUmVndWxhcl0gPSAnUm91bmQgb2ZmJ1xuICBvcHRpb25zW2RhdGV0aW1lLkR1cmF0aW9uUm91bmRpbmdNZXRob2QuVXBdID0gJ1JvdW5kIHVwJ1xuICBvcHRpb25zW2RhdGV0aW1lLkR1cmF0aW9uUm91bmRpbmdNZXRob2QuRG93bl0gPSAnUm91bmQgZG93bidcblxuICAvLyBHZW5lcmF0ZSBhIFNFTEVDVCBlbGVtZW50IGFuZCB1c2UgaXQncyBvcHRpb25zLlxuICBjb25zdCAkc2VsZWN0ID0gYnVpbGREcm9wZG93bkZyb21EaWN0aW9uYXJ5KHtcbiAgICBwbGFjZWhvbGRlcjogJ0RvblxcJ3Qgcm91bmQnLFxuICAgIG9wdGlvbnM6IG9wdGlvbnNcbiAgfSk7XG5cbiAgJGVsLmFwcGVuZCgkc2VsZWN0LmZpbmQoJ29wdGlvbicpKTtcbn1cblxuZnVuY3Rpb24gaW5pdFJlZG1pbmVBY3Rpdml0eURyb3Bkb3duKGVsOiBIVE1MRWxlbWVudCk6IHZvaWQge1xuICBjb25zdCAkZWwgPSAkKGVsKVxuICByZWRtaW5lU2VydmljZS5nZXRUaW1lRW50cnlBY3Rpdml0aWVzKChhY3Rpdml0aWVzOiBEcm9wZG93bk9wdGlvbltdIHwgbnVsbCkgPT4ge1xuICAgIGlmIChhY3Rpdml0aWVzID09PSBudWxsKSByZXR1cm5cblxuICAgIC8vIEdlbmVyYXRlIGEgU0VMRUNUIGVsZW1lbnQgYW5kIHVzZSBpdHMgb3B0aW9ucy5cbiAgICBjb25zdCAkc2VsZWN0ID0gYnVpbGREcm9wZG93bkZyb21SZWNvcmRzKHtcbiAgICAgIHBsYWNlaG9sZGVyOiAkZWwuZGF0YSgncGxhY2Vob2xkZXInKSxcbiAgICAgIHJlY29yZHM6IGFjdGl2aXRpZXNcbiAgICB9KTtcblxuICAgICRlbC5hcHBlbmQoJHNlbGVjdC5maW5kKCdvcHRpb24nKSkudmFsKCcnKTtcblxuICAgIGNvbnN0IHZhbHVlID0gJGVsLmRhdGEoJ3NlbGVjdGVkJykgfHwgJyc7XG4gICAgJGVsLnZhbCh2YWx1ZSkucmVtb3ZlRGF0YSgnc2VsZWN0ZWQnKTtcbiAgfSlcbn1cblxuZnVuY3Rpb24gaW5pdFRvZ2dsV29ya3NwYWNlRHJvcGRvd24oZWw6IEhUTUxFbGVtZW50KTogdm9pZCB7XG4gIGNvbnN0ICRlbCA9ICQoZWwpO1xuICByZWRtaW5lU2VydmljZS5nZXRUb2dnbFdvcmtzcGFjZXMoKHdvcmtzcGFjZXM6IG1vZGVscy5Ub2dnbFdvcmtzcGFjZVtdIHwgbnVsbCkgPT4ge1xuICAgIGlmICh3b3Jrc3BhY2VzID09PSBudWxsKSByZXR1cm5cblxuICAgIC8vIEdlbmVyYXRlIGEgU0VMRUNUIGVsZW1lbnQgYW5kIHVzZSBpdHMgb3B0aW9ucy5cbiAgICBjb25zdCAkc2VsZWN0ID0gYnVpbGREcm9wZG93bkZyb21SZWNvcmRzKHtcbiAgICAgIHBsYWNlaG9sZGVyOiAkZWwuZGF0YSgncGxhY2Vob2xkZXInKSBhcyBzdHJpbmcsXG4gICAgICByZWNvcmRzOiB3b3Jrc3BhY2VzIGFzIERyb3Bkb3duT3B0aW9uW11cbiAgICB9KVxuXG4gICAgJGVsLmFwcGVuZCgkc2VsZWN0LmZpbmQoJ29wdGlvbicpKVxuXG4gICAgY29uc3QgdmFsdWUgPSAkZWwuZGF0YSgnc2VsZWN0ZWQnKVxuICAgIGlmICgndW5kZWZpbmVkJyAhPT0gdHlwZW9mIHZhbHVlKSB7XG4gICAgICAkZWwudmFsKHZhbHVlKS5kYXRhKCdzZWxlY3RlZCcsIG51bGwpXG4gICAgfVxuICB9KTtcbn1cbiIsICJpbXBvcnQgKiBhcyBtb2RlbHMgZnJvbSAnLi9tb2RlbHMuanMnXG5pbXBvcnQgKiBhcyB1dGlscyBmcm9tICcuL3V0aWxzLmpzJ1xuaW1wb3J0ICogYXMgZGF0ZXRpbWUgZnJvbSAnLi9kYXRldGltZS5qcydcblxuZGVjbGFyZSBjb25zdCBUMlJfQlVUVE9OX0FDVElPTlM6IHN0cmluZ1xuZGVjbGFyZSBjb25zdCBUMlJfSUNPTl9TUFJJVEU6IHN0cmluZ1xuZGVjbGFyZSBjb25zdCBjb250ZXh0TWVudVJpZ2h0Q2xpY2s6IHsgKCk6IHZvaWQgfVxuXG5leHBvcnQgZnVuY3Rpb24gcmVuZGVyUmVkbWluZVByb2plY3RMYWJlbChwcm9qZWN0OiBtb2RlbHMuUHJvamVjdCk6IHN0cmluZyB7XG4gIGNvbnN0IGNsYXNzZXMgPSBbJ3Byb2plY3QnXTtcbiAgaWYgKHByb2plY3Quc3RhdHVzICE9IDEpIHtcbiAgICBjbGFzc2VzLnB1c2goJ2Nsb3NlZCcpXG4gIH1cblxuICByZXR1cm4gJzxhIGhyZWY9XCInICsgcHJvamVjdC5wYXRoICsgJ1wiIGNsYXNzPVwiJyArIGNsYXNzZXMuam9pbignICcpICsgJ1wiIHRhcmdldD1cIl9ibGFua1wiPjxzdHJvbmc+J1xuICAgICsgdXRpbHMuaHRtbEVudGl0eUVuY29kZShwcm9qZWN0Lm5hbWUpXG4gICAgKyAnPC9zdHJvbmc+PC9hPic7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiByZW5kZXJSZWRtaW5lUHJvamVjdFN0dWJMYWJlbCgpOiBzdHJpbmcge1xuICByZXR1cm4gJzxzcGFuIGNsYXNzPVwicHJvamVjdFwiPjxzdHJvbmc+LTwvc3Ryb25nPjwvc3Bhbj4nXG59XG5cbmV4cG9ydCBmdW5jdGlvbiByZW5kZXJSZWRtaW5lSXNzdWVMYWJlbChpc3N1ZTogbW9kZWxzLklzc3VlKTogc3RyaW5nIHtcbiAgY29uc3QgY2xhc3NlcyA9IFsnaXNzdWUnXVxuICBpZiAoaXNzdWUuaXNfY2xvc2VkKSB7XG4gICAgY2xhc3Nlcy5wdXNoKCdjbG9zZWQnKVxuICB9XG5cbiAgcmV0dXJuICc8YSBocmVmPVwiJyArIGlzc3VlLnBhdGggKyAnXCIgY2xhc3M9XCInICsgY2xhc3Nlcy5qb2luKCcgJykgKyAnXCIgdGFyZ2V0PVwiX2JsYW5rXCI+J1xuICAgICsgdXRpbHMuaHRtbEVudGl0eUVuY29kZShpc3N1ZSA/IGlzc3VlLnRyYWNrZXIubmFtZSA6ICctJylcbiAgICArIHV0aWxzLmh0bWxFbnRpdHlFbmNvZGUoaXNzdWUgPyAnICMnICsgaXNzdWUuaWQgOiAnJylcbiAgICArIHV0aWxzLmh0bWxFbnRpdHlFbmNvZGUoaXNzdWUuc3ViamVjdCA/ICc6ICcgKyBpc3N1ZS5zdWJqZWN0IDogJycpXG4gICAgKyAnPC9hPidcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHJlbmRlclJlZG1pbmVJc3N1ZVN0dWJMYWJlbChpc3N1ZUlkOiBudW1iZXIgfCBudWxsKTogc3RyaW5nIHtcbiAgaWYgKCFpc3N1ZUlkKSB7XG4gICAgcmV0dXJuICdVbmtub3duJ1xuICB9XG5cbiAgcmV0dXJuICcjJyArIGlzc3VlSWQudG9TdHJpbmcoKSArICc6IC0nXG59XG5cbmV4cG9ydCBmdW5jdGlvbiByZW5kZXJUb2dnbFJvdyhkYXRhOiBtb2RlbHMuVG9nZ2xUaW1lRW50cnkpOiBKUXVlcnk8SFRNTEVsZW1lbnQ+IHtcbiAgY29uc3QgaXNzdWUgPSBkYXRhLmlzc3VlXG4gIGNvbnN0IGlzc3VlTGFiZWw6IHN0cmluZyA9IGlzc3VlID8gcmVuZGVyUmVkbWluZUlzc3VlTGFiZWwoaXNzdWUpIDogcmVuZGVyUmVkbWluZUlzc3VlU3R1YkxhYmVsKGRhdGEuaXNzdWVfaWQpXG4gIGNvbnN0IHByb2plY3QgPSBkYXRhLnByb2plY3QgfHwgbnVsbFxuICBjb25zdCBwcm9qZWN0TGFiZWwgPSBwcm9qZWN0ID8gcmVuZGVyUmVkbWluZVByb2plY3RMYWJlbChwcm9qZWN0KSA6IHJlbmRlclJlZG1pbmVQcm9qZWN0U3R1YkxhYmVsKClcbiAgY29uc3Qgb0R1cmF0aW9uID0gZGF0YS5kdXJhdGlvbiBhcyBkYXRldGltZS5EdXJhdGlvblxuICBjb25zdCByRHVyYXRpb24gPSBkYXRhLnJvdW5kZWREdXJhdGlvbiBhcyBkYXRldGltZS5EdXJhdGlvblxuXG4gIGNvbnN0IG1hcmt1cCA9ICc8dHIgZGF0YS10MnItd2lkZ2V0PVwiVG9nZ2xSb3dcIj4nXG4gICAgKyAnPHRkIGNsYXNzPVwiY2hlY2tib3hcIj48aW5wdXQgY2xhc3M9XCJjYi1pbXBvcnRcIiB0eXBlPVwiY2hlY2tib3hcIiB2YWx1ZT1cIjFcIiB0aXRsZT1cIkNoZWNrIHRoaXMgYm94IGlmIHlvdSB3YW50IHRvIGltcG9ydCB0aGlzIGVudHJ5LlwiIC8+PC90ZD4nXG4gICAgKyAnPHRkIGNsYXNzPVwic3RhdHVzXCI+PC90ZD4nXG4gICAgKyAnPHRkIGNsYXNzPVwiaXNzdWVcIj4nXG4gICAgKyAnPGlucHV0IGRhdGEtcHJvcGVydHk9XCJpc3N1ZV9pZFwiIHR5cGU9XCJoaWRkZW5cIiAnXG4gICAgKyAnZGF0YS12YWx1ZT1cIicgKyB1dGlscy5odG1sRW50aXR5RW5jb2RlKGlzc3VlID8gaXNzdWUuaWQudG9TdHJpbmcoKSA6ICcnKSArICdcIiAnXG4gICAgKyAndmFsdWU9XCInICsgdXRpbHMuaHRtbEVudGl0eUVuY29kZShpc3N1ZSA/IGlzc3VlLmlkLnRvU3RyaW5nKCkgOiAnJykgKyAnXCIgLz4nXG4gICAgKyBwcm9qZWN0TGFiZWwgKyAnPGJyIC8+JyArIGlzc3VlTGFiZWxcbiAgICArICc8L3RkPidcbiAgICArICc8dGQgY2xhc3M9XCJjb21tZW50c1wiPidcbiAgICArICc8aW5wdXQgZGF0YS1wcm9wZXJ0eT1cImNvbW1lbnRzXCIgdHlwZT1cInRleHRcIiB2YWx1ZT1cIicgKyB1dGlscy5odG1sRW50aXR5RW5jb2RlKGRhdGEuY29tbWVudHMpICsgJ1wiIG1heGxlbmd0aD1cIjI1NVwiIC8+J1xuICAgICsgJzwvdGQ+J1xuICAgICsgJzx0ZCBjbGFzcz1cImFjdGl2aXR5XCI+J1xuICAgICsgJzxzZWxlY3QgZGF0YS1wcm9wZXJ0eT1cImFjdGl2aXR5X2lkXCIgcmVxdWlyZWQ9XCJyZXF1aXJlZFwiIGRhdGEtcGxhY2Vob2xkZXI9XCItXCIgZGF0YS10MnItd2lkZ2V0PVwiUmVkbWluZUFjdGl2aXR5RHJvcGRvd25cIj48L3NlbGVjdD4nXG4gICAgKyAnPC90ZD4nXG4gICAgKyAnPHRkIGNsYXNzPVwiaG91cnNcIj4nXG4gICAgKyAnPGlucHV0IGRhdGEtcHJvcGVydHk9XCJob3Vyc1wiIHJlcXVpcmVkPVwicmVxdWlyZWRcIiBkYXRhLXQyci13aWRnZXQ9XCJEdXJhdGlvbklucHV0XCIgdHlwZT1cInRleHRcIiB0aXRsZT1cIlZhbHVlIGFzIG9uIFRvZ2dsIGlzICcgKyBvRHVyYXRpb24uYXNISE1NKCkgKyAnLlwiIHZhbHVlPVwiJyArIHJEdXJhdGlvbi5hc0hITU0oKSArICdcIiBzaXplPVwiNlwiIG1heGxlbmd0aD1cIjVcIiAvPidcbiAgICArICc8L3RkPidcbiAgICArICc8L3RyPic7XG5cbiAgLy8gQXR0YWNoIHRoZSBlbnRyeSBmb3IgcmVmZXJlbmNlLlxuICBjb25zdCAkdHIgPSAkKG1hcmt1cCk7XG4gICR0ci5kYXRhKCd0MnIuZW50cnknLCBkYXRhKTtcblxuICBsZXQgc3RhdHVzTGFiZWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGxcblxuICBzd2l0Y2ggKGRhdGEuc3RhdHVzKSB7XG4gICAgY2FzZSAncGVuZGluZyc6XG4gICAgICBpZiAoZGF0YS5lcnJvcnMubGVuZ3RoID4gMCkge1xuICAgICAgICAkdHIuYWRkQ2xhc3MoJ3Qyci1lcnJvcicpO1xuICAgICAgICAkdHIuZmluZCgnOmlucHV0JykuYXR0cignZGlzYWJsZWQnLCAnZGlzYWJsZWQnKTtcbiAgICAgICAgc3RhdHVzTGFiZWwgPSByZW5kZXJJbXBvcnRTdGF0dXNMYWJlbCgnSW52YWxpZCcsIGRhdGEuZXJyb3JzLmpvaW4oXCJcXG5cIiksICdlcnJvcicpXG4gICAgICB9XG4gICAgICBicmVhaztcblxuICAgIGNhc2UgJ2ltcG9ydGVkJzpcbiAgICAgICR0ci5maW5kKCcuY2ItaW1wb3J0JykucmVtb3ZlQXR0cignY2hlY2tlZCcpO1xuICAgICAgJHRyLmFkZENsYXNzKCd0MnItc3VjY2VzcycpO1xuICAgICAgJHRyLmZpbmQoJzppbnB1dCcpLmF0dHIoJ2Rpc2FibGVkJywgJ2Rpc2FibGVkJyk7XG4gICAgICBzdGF0dXNMYWJlbCA9IHJlbmRlckltcG9ydFN0YXR1c0xhYmVsKCdJbXBvcnRlZCcpXG4gICAgICBicmVhaztcblxuICAgIGNhc2UgJ3J1bm5pbmcnOlxuICAgICAgJHRyLmFkZENsYXNzKCd0MnItcnVubmluZycpO1xuICAgICAgJHRyLmZpbmQoJzppbnB1dCcpLmF0dHIoJ2Rpc2FibGVkJywgJ2Rpc2FibGVkJyk7XG4gICAgICBzdGF0dXNMYWJlbCA9IHJlbmRlckltcG9ydFN0YXR1c0xhYmVsKFxuICAgICAgICAnUnVubmluZycsXG4gICAgICAgICdUaGUgdGltZXIgaXMgc3RpbGwgcnVubmluZyBvbiBUb2dnbC4nLFxuICAgICAgICAnZXJyb3InXG4gICAgICApXG4gICAgICBicmVhaztcblxuICAgIGRlZmF1bHQ6XG4gICAgICB0aHJvdyBgVW5yZWNvZ25pemVkIHN0YXR1czogJHtkYXRhLnN0YXR1c30uYFxuICB9XG5cbiAgaWYgKHN0YXR1c0xhYmVsKSB7XG4gICAgJHRyLmZpbmQoJ3RkLnN0YXR1cycpLmh0bWwoc3RhdHVzTGFiZWwpXG4gIH1cblxuICByZXR1cm4gJHRyO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gcmVuZGVyUmVkbWluZVJvdyhkYXRhOiBtb2RlbHMuVGltZUVudHJ5KTogSlF1ZXJ5PEhUTUxFbGVtZW50PiB7XG4gIGNvbnN0IGlzc3VlID0gZGF0YS5pc3N1ZVxuICBjb25zdCBpc3N1ZUxhYmVsID0gcmVuZGVyUmVkbWluZUlzc3VlTGFiZWwoaXNzdWUpXG4gIGNvbnN0IHByb2plY3QgPSBkYXRhLnByb2plY3RcbiAgY29uc3QgcHJvamVjdExhYmVsID0gcmVuZGVyUmVkbWluZVByb2plY3RMYWJlbChwcm9qZWN0KVxuICBjb25zdCBvRHVyYXRpb24gPSBkYXRhLmR1cmF0aW9uXG4gIG9EdXJhdGlvbi5yb3VuZFRvKDEsIGRhdGV0aW1lLkR1cmF0aW9uUm91bmRpbmdNZXRob2QuVXApXG5cbiAgY29uc3QgbWFya3VwID0gJzx0ciBpZD1cInRpbWUtZW50cnktJyArIGRhdGEuaWQgKyAnXCIgIGNsYXNzPVwidGltZS1lbnRyeSBoYXNjb250ZXh0bWVudVwiPidcbiAgICArICc8dGQgY2xhc3M9XCJzdWJqZWN0XCI+J1xuICAgICsgcHJvamVjdExhYmVsICsgJzxiciAvPicgKyBpc3N1ZUxhYmVsXG4gICAgKyAnPGlucHV0IHR5cGU9XCJjaGVja2JveFwiIG5hbWU9XCJpZHNbXVwiIHZhbHVlPVwiJyArIGRhdGEuaWQgKyAnXCIgaGlkZGVuIC8+J1xuICAgICsgJzwvdGQ+J1xuICAgICsgJzx0ZCBjbGFzcz1cImNvbW1lbnRzXCI+JyArIHV0aWxzLmh0bWxFbnRpdHlFbmNvZGUoZGF0YS5jb21tZW50cykgKyAnPC90ZD4nXG4gICAgKyAnPHRkIGNsYXNzPVwiYWN0aXZpdHlcIj4nICsgdXRpbHMuaHRtbEVudGl0eUVuY29kZShkYXRhLmFjdGl2aXR5Lm5hbWUpICsgJzwvdGQ+J1xuICAgICsgJzx0ZCBjbGFzcz1cImhvdXJzXCI+JyArIG9EdXJhdGlvbi5hc0hITU0oKSArICc8L3RkPidcbiAgICArICc8dGQgY2xhc3M9XCJidXR0b25zXCI+JyArIFQyUl9CVVRUT05fQUNUSU9OUyArICc8L3RkPidcbiAgICArICc8L3RyPic7XG5cbiAgY29uc3QgJHRyID0gJChtYXJrdXApXG4gICR0ci5maW5kKCcuanMtY29udGV4dG1lbnUnKS5vbignY2xpY2snLCBjb250ZXh0TWVudVJpZ2h0Q2xpY2spXG5cbiAgcmV0dXJuICR0clxufVxuXG4vKipcbiAqIFJldHVybnMgYW4gaW1wb3J0IHN0YXR1cyBsYWJlbCBlbGVtZW50LlxuICpcbiAqIEBwYXJhbSB7c3RyaW5nfSBsYWJlbFxuICogICBBIGxhYmVsLlxuICogQHBhcmFtIHtzdHJpbmd9IGRlc2NyaXB0aW9uXG4gKiAgIEEgZGVzY3JpcHRpb24gKGRpc3BsYXllZCBhcyB0b29sdGlwKS5cbiAqIEBwYXJhbSB7c3RyaW5nfSBpY29uXG4gKiAgIEFuIGljb24uIE9uZSBvZiBjaGVja2VkLCBlcnJvciwgd2Fybi5cbiAqXG4gKiBAcmV0dXJuIHtIVE1MRWxlbWVudH1cbiAqICAgQSBzcGFuIGVsZW1lbnQuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZW5kZXJJbXBvcnRTdGF0dXNMYWJlbChcbiAgbGFiZWw6IHN0cmluZyxcbiAgZGVzY3JpcHRpb246IHN0cmluZyB8IG51bGwgPSBudWxsLFxuICBpY29uID0gJ2NoZWNrZWQnXG4pOiBIVE1MRWxlbWVudCB7XG4gIGNvbnN0IGVsID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpXG4gIGVsLmRhdGFzZXQudDJyV2lkZ2V0ID0gJ1Rvb2x0aXAnXG4gIGVsLmNsYXNzTGlzdC5hZGQoJ2ljb24nLCBgaWNvbi0ke2ljb259YClcbiAgaWYgKGRlc2NyaXB0aW9uKSB7XG4gICAgZWwuc2V0QXR0cmlidXRlKCd0aXRsZScsIGRlc2NyaXB0aW9uKVxuICB9XG5cbiAgZWwuYXBwZW5kQ2hpbGQocmVuZGVySWNvbihTVEFUVVNfSUNPTlNbaWNvbl0gfHwgaWNvbikpXG5cbiAgY29uc3QgdGV4dCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKVxuICB0ZXh0LmNsYXNzTGlzdC5hZGQoJ2ljb24tbGFiZWwnKVxuICB0ZXh0LnRleHRDb250ZW50ID0gbGFiZWxcbiAgZWwuYXBwZW5kQ2hpbGQodGV4dClcblxuICByZXR1cm4gZWxcbn1cblxuLyoqXG4gKiBSZWRtaW5lJ3MgaWNvbiBmb3IgZWFjaCB0eXBlIG9mIHN0YXR1cyBsYWJlbC5cbiAqXG4gKiBSZWRtaW5lIGhhcyBubyBcImVycm9yXCIgaWNvbjsgbGlrZSBSZWRtaW5lLCB1c2UgXCJ3YXJuaW5nXCIsIHdoaWNoIHRoZVxuICogXCJpY29uLWVycm9yXCIgY2xhc3MgY29sb3JzIHJlZC5cbiAqL1xuY29uc3QgU1RBVFVTX0lDT05TOiB7IFt0eXBlOiBzdHJpbmddOiBzdHJpbmcgfSA9IHtcbiAgY2hlY2tlZDogJ2NoZWNrZWQnLFxuICBlcnJvcjogJ3dhcm5pbmcnXG59XG5cbi8qKlxuICogUmVuZGVycyBhbiBpY29uIGZyb20gUmVkbWluZSdzIFNWRyBpY29uIHNwcml0ZSwgbGlrZSBSZWRtaW5lJ3Mgc3ByaXRlX2ljb24uXG4gKlxuICogQHBhcmFtIHtzdHJpbmd9IG5hbWVcbiAqICAgQW4gaWNvbiBpbiBSZWRtaW5lJ3Mgc3ByaXRlLCBlLmcuIFwiY2hlY2tlZFwiIG9yIFwid2FybmluZ1wiLlxuICovXG5leHBvcnQgZnVuY3Rpb24gcmVuZGVySWNvbihuYW1lOiBzdHJpbmcpOiBTVkdFbGVtZW50IHtcbiAgY29uc3Qgc3ZnTnMgPSAnaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmcnXG5cbiAgY29uc3Qgc3ZnID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudE5TKHN2Z05zLCAnc3ZnJylcbiAgc3ZnLmNsYXNzTGlzdC5hZGQoJ3MxOCcsICdpY29uLXN2ZycpXG4gIHN2Zy5zZXRBdHRyaWJ1dGUoJ2FyaWEtaGlkZGVuJywgJ3RydWUnKVxuXG4gIGNvbnN0IHVzZSA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnROUyhzdmdOcywgJ3VzZScpXG4gIHVzZS5zZXRBdHRyaWJ1dGUoJ2hyZWYnLCBgJHtUMlJfSUNPTl9TUFJJVEV9I2ljb24tLSR7bmFtZX1gKVxuICBzdmcuYXBwZW5kQ2hpbGQodXNlKVxuXG4gIHJldHVybiBzdmdcbn1cbiIsICJkZWNsYXJlIGNvbnN0IFQyUl9SRURNSU5FX0FQSV9LRVk6IHN0cmluZ1xuXG5pbXBvcnQge0xvY2FsU3RvcmFnZX0gZnJvbSBcIi4vdDJyL3N0b3JhZ2UuanNcIlxuaW1wb3J0IHt0cmFuc2xhdGUgYXMgdH0gZnJvbSBcIi4vdDJyL2kxOG4uanNcIlxuaW1wb3J0IHtSZWRtaW5lQVBJU2VydmljZX0gZnJvbSBcIi4vdDJyL3NlcnZpY2VzLmpzXCJcbmltcG9ydCAqIGFzIHdpZGdldCBmcm9tIFwiLi90MnIvd2lkZ2V0cy5qc1wiXG5pbXBvcnQgKiBhcyBtb2RlbHMgZnJvbSBcIi4vdDJyL21vZGVscy5qc1wiXG5pbXBvcnQgKiBhcyByZW5kZXJlcnMgZnJvbSBcIi4vdDJyL3JlbmRlcmVycy5qc1wiXG5pbXBvcnQgKiBhcyBkYXRldGltZSBmcm9tIFwiLi90MnIvZGF0ZXRpbWUuanNcIlxuaW1wb3J0ICogYXMgdXRpbHMgZnJvbSBcIi4vdDJyL3V0aWxzLmpzXCJcbmltcG9ydCAqIGFzIGZsYXNoIGZyb20gXCIuL3Qyci9mbGFzaC5qc1wiXG5cbi8qKlxuICogVGhlICdJbXBvcnQgdG8gUmVkbWluZScgZm9ybS5cbiAqL1xuY2xhc3MgSW1wb3J0Rm9ybSB7XG4gIHJlYWRvbmx5IGVsZW1lbnQ6IEpRdWVyeTxIVE1MRWxlbWVudD5cbiAgcmVhZG9ubHkgaW1wb3J0QnV0dG9uOiBKUXVlcnk8SFRNTEVsZW1lbnQ+XG4gIHByaXZhdGUgZmlsdGVyRm9ybTogRmlsdGVyRm9ybVxuICBwcml2YXRlIHJlZG1pbmVBUEk6IFJlZG1pbmVBUElTZXJ2aWNlXG4gIHByaXZhdGUgcmVkbWluZVJlcG9ydDogUmVkbWluZVJlcG9ydFxuICBwcml2YXRlIHRvZ2dsUmVwb3J0OiBUb2dnbFJlcG9ydFxuXG4gIHB1YmxpYyBjb25zdHJ1Y3RvcihcbiAgICBlbGVtZW50OiBIVE1MRWxlbWVudCxcbiAgICBmaWx0ZXJGb3JtOiBGaWx0ZXJGb3JtLFxuICAgIHJlZG1pbmVBUEk6IFJlZG1pbmVBUElTZXJ2aWNlLFxuICAgIHJlZG1pbmVSZXBvcnQ6IFJlZG1pbmVSZXBvcnQsXG4gICAgdG9nZ2xSZXBvcnQ6IFRvZ2dsUmVwb3J0XG4gICkge1xuICAgIGNvbnN0IHRoYXQgPSB0aGlzXG4gICAgdGhpcy5lbGVtZW50ID0gJChlbGVtZW50KVxuICAgIHRoaXMuaW1wb3J0QnV0dG9uID0gdGhpcy5lbGVtZW50LmZpbmQoJyNidG4taW1wb3J0JylcblxuICAgIHRoaXMuZmlsdGVyRm9ybSA9IGZpbHRlckZvcm1cbiAgICB0aGlzLnJlZG1pbmVBUEkgPSByZWRtaW5lQVBJXG4gICAgdGhpcy5yZWRtaW5lUmVwb3J0ID0gcmVkbWluZVJlcG9ydFxuICAgIHRoaXMudG9nZ2xSZXBvcnQgPSB0b2dnbFJlcG9ydFxuXG4gICAgdGhpcy5maWx0ZXJGb3JtLmV2ZW50TWFuYWdlci5vbigncHJlU3VibWl0JywgZnVuY3Rpb24oKSB7XG4gICAgICB0aGF0LmRpc2FibGUoKVxuICAgIH0pXG5cbiAgICB0aGlzLmZpbHRlckZvcm0uZXZlbnRNYW5hZ2VyLm9uKCdwb3N0U3VibWl0JywgZnVuY3Rpb24oKSB7XG4gICAgICB0aGF0LmVuYWJsZSgpXG4gICAgfSlcblxuICAgIHRoaXMuZWxlbWVudC5vbignc3VibWl0JywgKCkgPT4ge1xuICAgICAgdGhhdC5vblN1Ym1pdCgpXG4gICAgICByZXR1cm4gZmFsc2VcbiAgICB9KVxuICB9XG5cbiAgcHVibGljIG9uU3VibWl0KCkge1xuICAgIGNvbnN0IHRoYXQgPSB0aGlzXG4gICAgY29uc3QgZmlsdGVyRm9ybVZhbHVlcyA9IHRoaXMuZmlsdGVyRm9ybS5nZXRWYWx1ZXMoKVxuXG4gICAgaWYgKCFjb25maXJtKHQoJ3Qyci5pbXBvcnRfY29uZmlybWF0aW9uJykpKSB7XG4gICAgICByZXR1cm5cbiAgICB9XG5cbiAgICB0aGlzLmRpc2FibGUoKVxuICAgIGZsYXNoLmNsZWFyKClcblxuICAgIC8vIElmIG5vIGVudHJpZXMgYXJlIHNlbGVjdGVkIGZvciBpbXBvcnQuXG4gICAgaWYgKHRoaXMudG9nZ2xSZXBvcnQuZWxlbWVudC5maW5kKCd0Ym9keSBpbnB1dC5jYi1pbXBvcnQnKS5maWx0ZXIoJzpjaGVja2VkJykubGVuZ3RoID09PSAwKSB7XG4gICAgICBmbGFzaC5lcnJvcih0KCd0MnIuZXJyb3Iubm9fZW50cmllc19zZWxlY3RlZCcpKTtcbiAgICAgIHRoaXMuZW5hYmxlKClcbiAgICAgIHJldHVyblxuICAgIH1cblxuICAgIGNvbnNvbGUuaW5mbygnU2VuZGluZyB0aW1lIGVudHJpZXMgdG8gUmVkbWluZS4nKVxuICAgIHRoaXMudG9nZ2xSZXBvcnQuZWxlbWVudC5maW5kKCd0Ym9keSB0cicpLmVhY2goZnVuY3Rpb24gKHRoaXM6IEhUTUxFbGVtZW50KSB7XG4gICAgICBjb25zdCAkdHIgPSAkKHRoaXMpXG5cbiAgICAgIC8vIElmIHRoZSBpdGVtIGlzIG5vdCBtYXJrZWQgZm9yIGltcG9ydCwgaWdub3JlIGl0LlxuICAgICAgaWYgKCEkdHIuZmluZCgnaW5wdXQuY2ItaW1wb3J0JykucHJvcCgnY2hlY2tlZCcpKSB7XG4gICAgICAgIHJldHVyblxuICAgICAgfVxuXG4gICAgICBjb25zdCB0aW1lRW50cnkgPSB7XG4gICAgICAgIHNwZW50X29uOiBmaWx0ZXJGb3JtVmFsdWVzWydkYXRlJ10gYXMgc3RyaW5nLFxuICAgICAgICBpc3N1ZV9pZDogcGFyc2VJbnQoJHRyLmZpbmQoJ1tkYXRhLXByb3BlcnR5PVwiaXNzdWVfaWRcIl0nKS52YWwoKSBhcyBzdHJpbmcpLFxuICAgICAgICBjb21tZW50czogJHRyLmZpbmQoJ1tkYXRhLXByb3BlcnR5PVwiY29tbWVudHNcIl0nKS52YWwoKSBhcyBzdHJpbmcsXG4gICAgICAgIGFjdGl2aXR5X2lkOiBwYXJzZUludCgkdHIuZmluZCgnW2RhdGEtcHJvcGVydHk9XCJhY3Rpdml0eV9pZFwiXScpLnZhbCgpIGFzIHN0cmluZyksXG4gICAgICAgIGhvdXJzOiAnMC4wMCdcbiAgICAgIH1cblxuICAgICAgLy8gQ29udmVydCB0aW1lIHRvIFJlZG1pbmUtZnJpZW5kbHkgZm9ybWF0LCBpLmUuIGhoOm1tLlxuICAgICAgY29uc3QgZHVyID0gbmV3IGRhdGV0aW1lLkR1cmF0aW9uKClcbiAgICAgIHRyeSB7XG4gICAgICAgIGR1ci5zZXRISE1NKCR0ci5maW5kKCdbZGF0YS1wcm9wZXJ0eT1cImhvdXJzXCJdJykudmFsKCkgYXMgc3RyaW5nKVxuICAgICAgICB0aW1lRW50cnkuaG91cnMgPSBkdXIuYXNEZWNpbWFsKClcbiAgICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgICAgY29uc29sZS53YXJuKCdFbnRyeSBpZ25vcmVkOiBJbnZhbGlkIGR1cmF0aW9uLicsIHRpbWVFbnRyeSlcbiAgICAgICAgcmV0dXJuXG4gICAgICB9XG5cbiAgICAgIC8vIElnbm9yZSBlbnRyaWVzIHdpdGggMCBkdXJhdGlvbi5cbiAgICAgIGlmIChkdXIuc2Vjb25kcyA8IDMwKSB7XG4gICAgICAgIGNvbnNvbGUud2FybignRW50cnkgaWdub3JlZDogRHVyYXRpb24gaXMgbGVzcyB0aGFuIDMwIHNlY29uZHMuJywgdGltZUVudHJ5KTtcbiAgICAgICAgcmV0dXJuXG4gICAgICB9XG5cbiAgICAgIHRoYXQucmVkbWluZUFQSS5wb3N0VGltZUVudHJ5KHtcbiAgICAgICAgdGltZV9lbnRyeTogdGltZUVudHJ5LFxuICAgICAgICB0b2dnbF9pZHM6ICR0ci5kYXRhKCd0MnIuZW50cnknKS5pZHNcbiAgICAgIH0sIChlcnJvcnM6IHN0cmluZ1tdKSA9PiB7XG4gICAgICAgIC8vIElmIGFsbCByZXF1ZXN0cyBoYXZlIGJlZW4gcHJvY2Vzc2VkLlxuICAgICAgICBpZiAodGhhdC5yZWRtaW5lQVBJLnJlcXVlc3RRdWV1ZS5sZW5ndGggPT09IDApIHtcbiAgICAgICAgICB0aGF0LmVuYWJsZSgpXG4gICAgICAgICAgdGhhdC5yZWRtaW5lUmVwb3J0LnVwZGF0ZSgpXG4gICAgICAgIH1cblxuICAgICAgICBpZiAoZXJyb3JzLmxlbmd0aCAhPT0gMCkge1xuICAgICAgICAgICR0ci5hZGRDbGFzcygndDJyLWVycm9yJylcbiAgICAgICAgICBjb25zdCBzdGF0dXNMYWJlbCA9IHJlbmRlcmVycy5yZW5kZXJJbXBvcnRTdGF0dXNMYWJlbCgnRmFpbGVkJywgZXJyb3JzLmpvaW4oXCJcXG5cIiksICdlcnJvcicpXG4gICAgICAgICAgJHRyLmZpbmQoJ3RkLnN0YXR1cycpLmh0bWwoc3RhdHVzTGFiZWwpXG5cbiAgICAgICAgICByZXR1cm5cbiAgICAgICAgfVxuXG4gICAgICAgICR0ci5hZGRDbGFzcygndDJyLXN1Y2Nlc3MnKVxuICAgICAgICAkdHIuZmluZCgnOmlucHV0JykuYXR0cignZGlzYWJsZWQnLCAnZGlzYWJsZWQnKVxuICAgICAgICAkdHIuZmluZCgnaW5wdXQuY2ItaW1wb3J0JykucmVtb3ZlQXR0cignY2hlY2tlZCcpXG5cbiAgICAgICAgY29uc3Qgc3RhdHVzTGFiZWwgPSByZW5kZXJlcnMucmVuZGVySW1wb3J0U3RhdHVzTGFiZWwoJ0ltcG9ydGVkJylcbiAgICAgICAgJHRyLmZpbmQoJ3RkLnN0YXR1cycpLmh0bWwoc3RhdHVzTGFiZWwpXG4gICAgICB9KVxuICAgIH0pXG4gIH1cblxuICAvKipcbiAgICogRGlzYWJsZXMgZm9ybSBzdWJtaXNzaW9uLlxuICAgKi9cbiAgcHVibGljIGRpc2FibGUoKSB7XG4gICAgdGhpcy5pbXBvcnRCdXR0b24uYXR0cignZGlzYWJsZWQnLCAnZGlzYWJsZWQnKVxuICB9XG5cbiAgLyoqXG4gICAqIEVuYWJsZXMgZm9ybSBzdWJtaXNzaW9uLlxuICAgKi9cbiAgcHVibGljIGVuYWJsZSgpIHtcbiAgICB0aGlzLmltcG9ydEJ1dHRvbi5yZW1vdmVBdHRyKCdkaXNhYmxlZCcpXG4gIH1cbn1cblxuLyoqXG4gKiBUaGUgZmlsdGVyL29wdGlvbnMgZm9ybS5cbiAqL1xuaW50ZXJmYWNlIEZpbHRlckZvcm1WYWx1ZXMge1xuICBkYXRlPzogc3RyaW5nLFxuICAnZGVmYXVsdC1hY3Rpdml0eS1pZCc/OiBudW1iZXIsXG4gICd0b2dnbC13b3Jrc3BhY2UtaWQnPzogbnVtYmVyLFxuICAncm91bmRpbmctdmFsdWUnPzogbnVtYmVyLFxuICAncm91bmRpbmctbWV0aG9kJz86IGRhdGV0aW1lLkR1cmF0aW9uUm91bmRpbmdNZXRob2Rcbn1cblxuY2xhc3MgRmlsdGVyRm9ybSB7XG4gIHJlYWRvbmx5IGVsZW1lbnQ6IEpRdWVyeTxIVE1MRWxlbWVudD5cbiAgcmVhZG9ubHkgZXZlbnRNYW5hZ2VyOiB1dGlscy5FdmVudE1hbmFnZXJcbiAgcHJpdmF0ZSBsb2NhbFN0b3JhZ2U6IExvY2FsU3RvcmFnZVxuXG4gIHB1YmxpYyBjb25zdHJ1Y3RvcihlbGVtZW50OiBIVE1MRWxlbWVudCwgbG9jYWxTdG9yYWdlOiBMb2NhbFN0b3JhZ2UpIHtcbiAgICBjb25zdCB0aGF0ID0gdGhpc1xuICAgIHRoaXMuZWxlbWVudCA9ICQoZWxlbWVudClcbiAgICB0aGlzLmxvY2FsU3RvcmFnZSA9IGxvY2FsU3RvcmFnZVxuICAgIHRoaXMuZXZlbnRNYW5hZ2VyID0gbmV3IHV0aWxzLkV2ZW50TWFuYWdlcigpXG5cbiAgICAvLyBJbml0aWFsaXplIGFwcGx5IGZpbHRlcnMgYnV0dG9uLlxuICAgIHRoaXMuZWxlbWVudC5maW5kKCcjYnRuLWFwcGx5LWZpbHRlcnMnKVxuICAgICAgLm9uKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgcmV0dXJuIHRoYXQub25TdWJtaXQoKVxuICAgICAgfSlcblxuICAgIC8vIEluaXRpYWxpemUgcmVzZXQgZmlsdGVycyBidXR0b24uXG4gICAgdGhpcy5lbGVtZW50LmZpbmQoJyNidG4tcmVzZXQtZmlsdGVycycpXG4gICAgICAub24oJ2NsaWNrJywoKSA9PiB7XG4gICAgICAgIHRoYXQucmVzZXQoKVxuICAgICAgICByZXR1cm4gZmFsc2VcbiAgICAgIH0pXG5cbiAgICAvLyBTaG93IHRoZSByb3VuZGluZyB2YWx1ZSBvbmx5IHdoZW4gYSByb3VuZGluZyBtZXRob2QgaXMgY2hvc2VuLlxuICAgIHRoaXMuZWxlbWVudC5maW5kKCcjcm91bmRpbmctbWV0aG9kJylcbiAgICAgIC5vbignY2hhbmdlJywgKCkgPT4ge1xuICAgICAgICB0aGF0LnRvZ2dsZVJvdW5kaW5nVmFsdWUoKVxuICAgICAgfSlcblxuICAgIC8vIEhhbmRsZSBmaWx0ZXIgZm9ybSBzdWJtaXNzaW9uLlxuICAgIHRoaXMuZWxlbWVudC5vbignc3VibWl0JywoZSkgPT4ge1xuICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpXG4gICAgICByZXR1cm4gdGhhdC5vblN1Ym1pdCgpXG4gICAgfSk7XG4gIH1cblxuICBwdWJsaWMgZ2V0RGVmYXVsdHMoKTogRmlsdGVyRm9ybVZhbHVlcyB7XG4gICAgY29uc3QgdmFsdWVzOiBGaWx0ZXJGb3JtVmFsdWVzID0ge31cblxuICAgIHZhbHVlc1snZGF0ZSddID0gKG5ldyBkYXRldGltZS5EYXRlVGltZSkudG9IVE1MRGF0ZVN0cmluZygpXG5cbiAgICBjb25zdCB3b3Jrc3BhY2VJZCA9IHRoaXMubG9jYWxTdG9yYWdlLmdldCgndG9nZ2wtd29ya3NwYWNlLWlkJylcbiAgICBpZiAod29ya3NwYWNlSWQpIHtcbiAgICAgIHZhbHVlc1sndG9nZ2wtd29ya3NwYWNlLWlkJ10gPSBwYXJzZUludCh3b3Jrc3BhY2VJZCBhcyBzdHJpbmcpXG4gICAgfVxuXG4gICAgY29uc3QgZGVmYXVsdEFjdGl2aXR5SWQgPSB0aGlzLmxvY2FsU3RvcmFnZS5nZXQoJ2RlZmF1bHQtYWN0aXZpdHktaWQnKVxuICAgIGlmIChkZWZhdWx0QWN0aXZpdHlJZCkge1xuICAgICAgdmFsdWVzWydkZWZhdWx0LWFjdGl2aXR5LWlkJ10gPSBwYXJzZUludChkZWZhdWx0QWN0aXZpdHlJZCBhcyBzdHJpbmcpXG4gICAgfVxuXG4gICAgY29uc3Qgcm91bmRpbmdWYWx1ZSA9IHRoaXMubG9jYWxTdG9yYWdlLmdldCgncm91bmRpbmctdmFsdWUnKSBhcyBzdHJpbmcgfHwgJzAnXG4gICAgdmFsdWVzWydyb3VuZGluZy12YWx1ZSddID0gcGFyc2VJbnQocm91bmRpbmdWYWx1ZSlcblxuICAgIGNvbnN0IHJvdW5kaW5nTWV0aG9kID0gdGhpcy5sb2NhbFN0b3JhZ2UuZ2V0KCdyb3VuZGluZy1tZXRob2QnKSBhcyBkYXRldGltZS5EdXJhdGlvblJvdW5kaW5nTWV0aG9kXG4gICAgaWYgKHJvdW5kaW5nTWV0aG9kKSB7XG4gICAgICB2YWx1ZXNbJ3JvdW5kaW5nLW1ldGhvZCddID0gcm91bmRpbmdNZXRob2QgYXMgZGF0ZXRpbWUuRHVyYXRpb25Sb3VuZGluZ01ldGhvZFxuICAgIH1cblxuICAgIHJldHVybiB2YWx1ZXNcbiAgfVxuXG4gIHB1YmxpYyBnZXRWYWx1ZXMoKTogRmlsdGVyRm9ybVZhbHVlcyB7XG4gICAgY29uc3QgdmFsdWVzOiBGaWx0ZXJGb3JtVmFsdWVzID0ge31cblxuICAgIGNvbnN0ICRkZWZhdWx0QWN0aXZpdHlJZCA9ICQoJ3NlbGVjdCNkZWZhdWx0LWFjdGl2aXR5LWlkJylcbiAgICBjb25zdCBkZWZhdWx0QWN0aXZpdHlJZCA9ICRkZWZhdWx0QWN0aXZpdHlJZC52YWwoKSB8fCAkZGVmYXVsdEFjdGl2aXR5SWQuZGF0YSgnc2VsZWN0ZWQnKVxuICAgIGlmIChkZWZhdWx0QWN0aXZpdHlJZCkge1xuICAgICAgdmFsdWVzWydkZWZhdWx0LWFjdGl2aXR5LWlkJ10gPSBwYXJzZUludChkZWZhdWx0QWN0aXZpdHlJZCBhcyBzdHJpbmcpXG4gICAgfVxuXG4gICAgY29uc3QgJHRvZ2dsV29ya3NwYWNlSWQgPSAkKCdzZWxlY3QjdG9nZ2wtd29ya3NwYWNlLWlkJylcbiAgICBjb25zdCB0b2dnbFdvcmtzcGFjZUlkID0gJHRvZ2dsV29ya3NwYWNlSWQudmFsKCkgfHwgJHRvZ2dsV29ya3NwYWNlSWQuZGF0YSgnc2VsZWN0ZWQnKVxuICAgIGlmICh0b2dnbFdvcmtzcGFjZUlkKSB7XG4gICAgICB2YWx1ZXNbJ3RvZ2dsLXdvcmtzcGFjZS1pZCddID0gdG9nZ2xXb3Jrc3BhY2VJZFxuICAgIH1cblxuICAgIGNvbnN0IHNSb3VuZGluZ1ZhbHVlID0gJCgnaW5wdXQjcm91bmRpbmctdmFsdWUnKS52YWwoKSBhcyBzdHJpbmdcbiAgICBjb25zdCBuUm91bmRpbmdWYWx1ZSA9IHBhcnNlSW50KHNSb3VuZGluZ1ZhbHVlKVxuICAgIGlmIChzUm91bmRpbmdWYWx1ZSAmJiAhaXNOYU4oblJvdW5kaW5nVmFsdWUpKSB7XG4gICAgICB2YWx1ZXNbJ3JvdW5kaW5nLXZhbHVlJ10gPSBwYXJzZUludChzUm91bmRpbmdWYWx1ZSlcbiAgICB9XG5cbiAgICBjb25zdCByb3VuZGluZ01ldGhvZCA9ICQoJ3NlbGVjdCNyb3VuZGluZy1tZXRob2QnKS52YWwoKSBhcyBkYXRldGltZS5EdXJhdGlvblJvdW5kaW5nTWV0aG9kXG4gICAgaWYgKHJvdW5kaW5nTWV0aG9kKSB7XG4gICAgICB2YWx1ZXNbJ3JvdW5kaW5nLW1ldGhvZCddID0gcm91bmRpbmdNZXRob2QgYXMgZGF0ZXRpbWUuRHVyYXRpb25Sb3VuZGluZ01ldGhvZFxuICAgIH1cblxuICAgIGNvbnN0IHNEYXRlOiBzdHJpbmcgPSAkKCcjZGF0ZScpLnZhbCgpIGFzIHN0cmluZ1xuICAgIHRyeSB7XG4gICAgICBkYXRldGltZS5EYXRlVGltZS5mcm9tU3RyaW5nKHNEYXRlKVxuICAgICAgdmFsdWVzWydkYXRlJ10gPSBzRGF0ZVxuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoZSlcbiAgICB9XG5cbiAgICByZXR1cm4gdmFsdWVzXG4gIH1cblxuICBwdWJsaWMgc2V0VmFsdWVzKHZhbHVlczogRmlsdGVyRm9ybVZhbHVlcykge1xuICAgIHRoaXMuZWxlbWVudFxuICAgICAgLmZpbmQoJzppbnB1dCcpXG4gICAgICAuZWFjaChmdW5jdGlvbiAoKSB7XG4gICAgICAgIGNvbnN0ICRmaWVsZCA9ICQodGhpcylcbiAgICAgICAgY29uc3QgbmFtZSA9ICRmaWVsZC5hdHRyKCduYW1lJykgYXMgc3RyaW5nXG5cbiAgICAgICAgaWYgKCFuYW1lKSByZXR1cm5cblxuICAgICAgICBzd2l0Y2ggKG5hbWUpIHtcbiAgICAgICAgICBjYXNlICdkYXRlJzpcbiAgICAgICAgICAgIGlmICghdmFsdWVzWydkYXRlJ10pIHJldHVyblxuXG4gICAgICAgICAgICAkZmllbGQudmFsKHZhbHVlc1snZGF0ZSddIGFzIHN0cmluZylcbiAgICAgICAgICAgIGJyZWFrXG5cbiAgICAgICAgICBjYXNlICdkZWZhdWx0LWFjdGl2aXR5LWlkJzpcbiAgICAgICAgICAgIGlmICghdmFsdWVzWydkZWZhdWx0LWFjdGl2aXR5LWlkJ10pIHJldHVyblxuXG4gICAgICAgICAgICAkZmllbGRcbiAgICAgICAgICAgICAgLmRhdGEoJ3NlbGVjdGVkJywgdmFsdWVzWydkZWZhdWx0LWFjdGl2aXR5LWlkJ10gYXMgbnVtYmVyKVxuICAgICAgICAgICAgICAudmFsKHZhbHVlc1snZGVmYXVsdC1hY3Rpdml0eS1pZCddIGFzIG51bWJlcilcbiAgICAgICAgICAgIGJyZWFrXG5cbiAgICAgICAgICBjYXNlICd0b2dnbC13b3Jrc3BhY2UtaWQnOlxuICAgICAgICAgICAgaWYgKCF2YWx1ZXNbJ3RvZ2dsLXdvcmtzcGFjZS1pZCddKSByZXR1cm5cblxuICAgICAgICAgICAgJGZpZWxkXG4gICAgICAgICAgICAgIC5kYXRhKCdzZWxlY3RlZCcsIHZhbHVlc1sndG9nZ2wtd29ya3NwYWNlLWlkJ10gYXMgbnVtYmVyKVxuICAgICAgICAgICAgICAudmFsKHZhbHVlc1sndG9nZ2wtd29ya3NwYWNlLWlkJ10gYXMgbnVtYmVyKVxuICAgICAgICAgICAgYnJlYWtcblxuICAgICAgICAgIGNhc2UgJ3JvdW5kaW5nLW1ldGhvZCc6XG4gICAgICAgICAgICBpZiAoIXZhbHVlc1sncm91bmRpbmctbWV0aG9kJ10pIHJldHVyblxuXG4gICAgICAgICAgICAkZmllbGQudmFsKHZhbHVlc1sncm91bmRpbmctbWV0aG9kJ10gYXMgc3RyaW5nKVxuICAgICAgICAgICAgYnJlYWtcblxuICAgICAgICAgIGNhc2UgJ3JvdW5kaW5nLXZhbHVlJzpcbiAgICAgICAgICAgIGlmICghdmFsdWVzWydyb3VuZGluZy12YWx1ZSddKSByZXR1cm5cblxuICAgICAgICAgICAgJGZpZWxkLnZhbCh2YWx1ZXNbJ3JvdW5kaW5nLXZhbHVlJ10gYXMgbnVtYmVyKVxuICAgICAgICAgICAgYnJlYWtcblxuICAgICAgICAgIGRlZmF1bHQ6XG4gICAgICAgICAgICB0aHJvdyBgVW5leHBlY3RlZCBmaWVsZDogJHtuYW1lfWBcbiAgICAgICAgfVxuICAgICAgfSlcblxuICAgIHRoaXMudG9nZ2xlUm91bmRpbmdWYWx1ZSgpXG4gIH1cblxuICAvKipcbiAgICogU2hvd3MgdGhlIHJvdW5kaW5nIHZhbHVlIG9ubHkgd2hlbiBhIHJvdW5kaW5nIG1ldGhvZCBpcyBjaG9zZW4uXG4gICAqL1xuICBwcml2YXRlIHRvZ2dsZVJvdW5kaW5nVmFsdWUoKTogdm9pZCB7XG4gICAgY29uc3QgbWV0aG9kID0gdGhpcy5lbGVtZW50LmZpbmQoJyNyb3VuZGluZy1tZXRob2QnKS52YWwoKVxuICAgIHRoaXMuZWxlbWVudC5maW5kKCcucm91bmRpbmctdGV4dCwgI3JvdW5kaW5nLXZhbHVlJykucHJvcCgnaGlkZGVuJywgIW1ldGhvZClcbiAgfVxuXG4gIHB1YmxpYyByZXNldCh2YWx1ZXM6IEZpbHRlckZvcm1WYWx1ZXMgPSB7fSkge1xuICAgIGNvbnN0IGRlZmF1bHRzID0gdGhpcy5nZXREZWZhdWx0cygpXG5cbiAgICBpZiAoIXZhbHVlc1snZGF0ZSddKSB7XG4gICAgICB2YWx1ZXNbJ2RhdGUnXSA9IGRlZmF1bHRzWydkYXRlJ11cbiAgICB9XG5cbiAgICBpZiAoIXZhbHVlc1snZGVmYXVsdC1hY3Rpdml0eS1pZCddKSB7XG4gICAgICB2YWx1ZXNbJ2RlZmF1bHQtYWN0aXZpdHktaWQnXSA9IGRlZmF1bHRzWydkZWZhdWx0LWFjdGl2aXR5LWlkJ11cbiAgICB9XG5cbiAgICBpZiAoIXZhbHVlc1sndG9nZ2wtd29ya3NwYWNlLWlkJ10pIHtcbiAgICAgIHZhbHVlc1sndG9nZ2wtd29ya3NwYWNlLWlkJ10gPSBkZWZhdWx0c1sndG9nZ2wtd29ya3NwYWNlLWlkJ11cbiAgICB9XG5cbiAgICBpZiAoIXZhbHVlc1sncm91bmRpbmctbWV0aG9kJ10pIHtcbiAgICAgIHZhbHVlc1sncm91bmRpbmctbWV0aG9kJ10gPSBkZWZhdWx0c1sncm91bmRpbmctbWV0aG9kJ11cbiAgICB9XG5cbiAgICBpZiAoIXZhbHVlc1sncm91bmRpbmctdmFsdWUnXSkge1xuICAgICAgdmFsdWVzWydyb3VuZGluZy12YWx1ZSddID0gZGVmYXVsdHNbJ3JvdW5kaW5nLXZhbHVlJ11cbiAgICB9XG5cbiAgICB0aGlzLmVsZW1lbnQuZmluZCgnOmlucHV0JykudmFsKCcnKVxuICAgIHRoaXMuc2V0VmFsdWVzKHZhbHVlcylcbiAgICB0aGlzLm9uU3VibWl0KClcbiAgfVxuXG4gIHB1YmxpYyBvblN1Ym1pdCgpIHtcbiAgICB0aGlzLmV2ZW50TWFuYWdlci50cmlnZ2VyKCdwcmVTdWJtaXQnKVxuICAgIGNvbnN0IHZhbHVlcyA9IHRoaXMuZ2V0VmFsdWVzKClcblxuICAgIGlmICghdmFsdWVzWydkYXRlJ10pIHtcbiAgICAgIHRoaXMuZWxlbWVudC5maW5kKCcjZGF0ZScpLnRyaWdnZXIoJ2ZvY3VzJylcbiAgICAgIHJldHVybiBmYWxzZVxuICAgIH1cblxuICAgIC8vIFN0b3JlIGRhdGUgYW5kIHVwZGF0ZSBVUkwgaGFzaC5cbiAgICBjb25zdCBvRGF0ZSA9IGRhdGV0aW1lLkRhdGVUaW1lLmZyb21TdHJpbmcodmFsdWVzWydkYXRlJ10pXG4gICAgaWYgKCFvRGF0ZSkge1xuICAgICAgZmxhc2guZXJyb3IodCgndDJyLmVycm9yLmRhdGVfaW52YWxpZCcpKVxuICAgICAgdGhpcy5lbGVtZW50LmZpbmQoJyNkYXRlJykudHJpZ2dlcignZm9jdXMnKVxuICAgICAgcmV0dXJuIGZhbHNlXG4gICAgfVxuXG4gICAgdGhpcy5sb2NhbFN0b3JhZ2Uuc2V0KCdkZWZhdWx0LWFjdGl2aXR5LWlkJywgdmFsdWVzWydkZWZhdWx0LWFjdGl2aXR5LWlkJ10pXG4gICAgdGhpcy5sb2NhbFN0b3JhZ2Uuc2V0KCd0b2dnbC13b3Jrc3BhY2UtaWQnLCB2YWx1ZXNbJ3RvZ2dsLXdvcmtzcGFjZS1pZCddKVxuICAgIHRoaXMubG9jYWxTdG9yYWdlLnNldCgncm91bmRpbmctdmFsdWUnLCB2YWx1ZXNbJ3JvdW5kaW5nLXZhbHVlJ10pXG4gICAgdGhpcy5sb2NhbFN0b3JhZ2Uuc2V0KCdyb3VuZGluZy1tZXRob2QnLCB2YWx1ZXNbJ3JvdW5kaW5nLW1ldGhvZCddKVxuXG4gICAgY29uc29sZS5pbmZvKCdGaWx0ZXIgdXBkYXRlZCcsIHZhbHVlcyk7XG5cbiAgICB3aW5kb3cubG9jYXRpb24uaGFzaCA9IG9EYXRlLnRvSFRNTERhdGVTdHJpbmcoKVxuICAgICQoJ2gyIC5kYXRlJykuaHRtbCgnKCcgKyBvRGF0ZS5kYXRlLnRvTG9jYWxlRGF0ZVN0cmluZygpICsgJyknKVxuXG4gICAgdGhpcy5ldmVudE1hbmFnZXIudHJpZ2dlcigncG9zdFN1Ym1pdCcpXG5cbiAgICByZXR1cm4gZmFsc2VcbiAgfVxufVxuXG4vKipcbiAqIFRoZSBSZWRtaW5lIHJlcG9ydCB0YWJsZS5cbiAqL1xuY2xhc3MgUmVkbWluZVJlcG9ydCB7XG4gIHJlYWRvbmx5IGVsZW1lbnQ6IEpRdWVyeTxIVE1MRWxlbWVudD5cbiAgcmVhZG9ubHkgbGFzdEltcG9ydGVkOiBKUXVlcnk8SFRNTEVsZW1lbnQ+XG4gIHN0YXRpYyBfaW5zdGFuY2U6IFJlZG1pbmVSZXBvcnQgfCBudWxsXG4gIHByaXZhdGUgZmlsdGVyRm9ybTogRmlsdGVyRm9ybVxuICBwcml2YXRlIHJlZG1pbmVBUEk6IFJlZG1pbmVBUElTZXJ2aWNlXG5cbiAgcHVibGljIGNvbnN0cnVjdG9yKGVsZW1lbnQ6IEhUTUxFbGVtZW50LCBmaWx0ZXJGb3JtOiBGaWx0ZXJGb3JtLCByZWRtaW5lQVBJOiBSZWRtaW5lQVBJU2VydmljZSkge1xuICAgIGNvbnN0IHRoYXQgPSB0aGlzXG4gICAgdGhpcy5lbGVtZW50ID0gJChlbGVtZW50KVxuICAgIHRoaXMubGFzdEltcG9ydGVkID0gJCgnI2xhc3QtaW1wb3J0ZWQnKVxuICAgIHRoaXMuZmlsdGVyRm9ybSA9IGZpbHRlckZvcm1cbiAgICB0aGlzLnJlZG1pbmVBUEkgPSByZWRtaW5lQVBJXG5cbiAgICB0aGlzLmZpbHRlckZvcm0uZXZlbnRNYW5hZ2VyLm9uKCdwb3N0U3VibWl0JywgZnVuY3Rpb24oKSB7XG4gICAgICB0aGF0LnVwZGF0ZSgpXG4gICAgfSlcbiAgfVxuXG4gIHB1YmxpYyB1cGRhdGUoKSB7XG4gICAgY29uc3QgdGhhdCA9IHRoaXNcblxuICAgIHRoaXMuc2hvd0xvYWRlcigpXG4gICAgdGhpcy5tYWtlRW1wdHkoKVxuXG4gICAgY29uc3Qgc0RhdGU6IHN0cmluZyA9IHRoaXMuZmlsdGVyRm9ybS5nZXRWYWx1ZXMoKVsnZGF0ZSddIGFzIHN0cmluZ1xuICAgIGNvbnN0IG9EYXRlID0gZGF0ZXRpbWUuRGF0ZVRpbWUuZnJvbVN0cmluZyhzRGF0ZSlcblxuICAgIHRoaXMudXBkYXRlTGluayhvRGF0ZSlcbiAgICB0aGlzLnVwZGF0ZUxhc3RJbXBvcnREYXRlKClcblxuICAgIGNvbnN0IHF1ZXJ5ID0geyBmcm9tOiBvRGF0ZSwgdGlsbDogb0RhdGUgfVxuICAgIHRoaXMucmVkbWluZUFQSS5nZXRUaW1lRW50cmllcyhxdWVyeSwgKGVudHJpZXM6IG1vZGVscy5UaW1lRW50cnlbXSB8IG51bGwpID0+IHtcbiAgICAgIGlmIChlbnRyaWVzID09PSBudWxsKSB7XG4gICAgICAgIGVudHJpZXMgPSBbXVxuICAgICAgfVxuXG4gICAgICBpZiAoZW50cmllcy5sZW5ndGggPT09IDApIHtcbiAgICAgICAgdGhhdC5zaG93RW1wdHlNZXNzYWdlKClcbiAgICAgIH1cblxuICAgICAgZm9yIChjb25zdCB0aW1lX2VudHJ5IG9mIGVudHJpZXMpIHtcbiAgICAgICAgY29uc3QgbWFya3VwID0gcmVuZGVyZXJzLnJlbmRlclJlZG1pbmVSb3codGltZV9lbnRyeSlcbiAgICAgICAgdGhhdC5lbGVtZW50LmZpbmQoJ3Rib2R5JykuYXBwZW5kKG1hcmt1cClcbiAgICAgIH1cblxuICAgICAgdGhhdC51cGRhdGVUb3RhbCgpXG4gICAgICB0aGF0LmhpZGVMb2FkZXIoKVxuICAgIH0pO1xuICB9XG5cbiAgLyoqXG4gICAqIFVwZGF0ZXMgdGhlIGxpbmsgdG8gdGhlIFJlZG1pbmUgcmVwb3J0IHBhZ2UuXG4gICAqXG4gICAqIEBwYXJhbSBkYXRlXG4gICAqICAgUmVwb3J0IGRhdGUuXG4gICAqL1xuICBwcml2YXRlIHVwZGF0ZUxpbmsoZGF0ZTogZGF0ZXRpbWUuRGF0ZVRpbWUpIHtcbiAgICBjb25zdCB1cmwgPSBgL3RpbWVfZW50cmllcz91dGY4PVx1MjcxMyZzZXRfZmlsdGVyPTEmc29ydD1zcGVudF9vbjpkZXNjJmZbXT1zcGVudF9vbiZvcFtzcGVudF9vbl09JTNEJnZbc3BlbnRfb25dW109WyR7ZGF0ZS50b0hUTUxEYXRlU3RyaW5nKCl9XSZmW109dXNlcl9pZCZvcFt1c2VyX2lkXT0lM0Qmdlt1c2VyX2lkXVtdPW1lJmNbXT1wcm9qZWN0JmNbXT1zcGVudF9vbiZjW109dXNlciZjW109YWN0aXZpdHkmY1tdPWlzc3VlJmNbXT1jb21tZW50cyZjW109aG91cnMmZ3JvdXBfYnk9c3BlbnRfb24mdFtdPWhvdXJzJnRbXT1gXG4gICAgJCgnI3JlZG1pbmUtcmVwb3J0LWxpbmsnKS5hdHRyKCdocmVmJywgdXJsKVxuICB9XG5cbiAgcHVibGljIHVwZGF0ZVRvdGFsKCkge1xuICAgIGNvbnN0IHRvdGFsID0gbmV3IGRhdGV0aW1lLkR1cmF0aW9uKClcblxuICAgIC8vIEl0ZXJhdGUgb3ZlciBhbGwgcm93cyBhbmQgYWRkIHRoZSBob3Vycy5cbiAgICB0aGlzLmVsZW1lbnQuZmluZCgndGJvZHkgdHIgLmhvdXJzJylcbiAgICAgIC5lYWNoKGZ1bmN0aW9uICgpIHtcbiAgICAgICAgY29uc3QgaG91cnMgPSAkKHRoaXMpLnRleHQoKS50cmltKCk7XG4gICAgICAgIGlmIChob3Vycy5sZW5ndGggPiAwKSB7XG4gICAgICAgICAgdG90YWwuYWRkKG5ldyBkYXRldGltZS5EdXJhdGlvbihob3VycykpO1xuICAgICAgICB9XG4gICAgICB9KVxuXG4gICAgdGhpcy5lbGVtZW50LmZpbmQoJ1tkYXRhLXByb3BlcnR5PVwidG90YWwtaG91cnNcIl0nKS5odG1sKHRvdGFsLmFzSEhNTSgpKTtcbiAgfVxuXG4gIC8qKlxuICAgKiBVcGRhdGVzIHRoZSBkYXRlIG9mIHRoZSBsYXRlc3QgdGltZSBlbnRyeSBvbiBSZWRtaW5lLlxuICAgKi9cbiAgcHVibGljIHVwZGF0ZUxhc3RJbXBvcnREYXRlKCkge1xuICAgIGNvbnN0IHRoYXQgPSB0aGlzXG5cbiAgICB0aGlzLmxhc3RJbXBvcnRlZFxuICAgICAgLmh0bWwoJyZuYnNwOycpXG4gICAgICAuYWRkQ2xhc3MoJ3Qyci1sb2FkaW5nJylcblxuICAgIHRoaXMucmVkbWluZUFQSS5nZXRMYXN0SW1wb3J0RGF0ZSgobGFzdEltcG9ydERhdGU6IGRhdGV0aW1lLkRhdGVUaW1lIHwgbnVsbCkgPT4ge1xuICAgICAgY29uc3Qgc0RhdGUgPSBsYXN0SW1wb3J0RGF0ZSA/IGxhc3RJbXBvcnREYXRlLmRhdGUudG9Mb2NhbGVEYXRlU3RyaW5nKCkgOiAnVW5rbm93bidcbiAgICAgIHRoYXQubGFzdEltcG9ydGVkLnRleHQoc0RhdGUpLnJlbW92ZUNsYXNzKCd0MnItbG9hZGluZycpXG4gICAgfSlcbiAgfVxuXG4gIHB1YmxpYyBzaG93RW1wdHlNZXNzYWdlKCkge1xuICAgIGNvbnN0IGNvbHNwYW4gPSB0aGlzLmVsZW1lbnQuZmluZCgndGhlYWQgdHI6Zmlyc3QgdGgnKS5sZW5ndGhcbiAgICBjb25zdCBtZXNzYWdlID0gdCgndDJyLmVycm9yLmxpc3RfZW1wdHknKVxuICAgIGNvbnN0IG1hcmt1cCA9IGA8dHI+PHRkIGNvbHNwYW49XCIke2NvbHNwYW59XCI+JHttZXNzYWdlfTwvdGQ+PC90cj5gXG4gICAgdGhpcy5lbGVtZW50LmZpbmQoJ3Rib2R5JykuaHRtbChtYXJrdXApO1xuICB9XG5cbiAgcHJpdmF0ZSBtYWtlRW1wdHkoKSB7XG4gICAgdGhpcy5lbGVtZW50LmZpbmQoJ3Rib2R5JykuaHRtbCgnJylcbiAgfVxuXG4gIHB1YmxpYyBzaG93TG9hZGVyKCkge1xuICAgIHRoaXMuZWxlbWVudC5hZGRDbGFzcygndDJyLWxvYWRpbmcnKVxuICB9XG5cbiAgcHVibGljIGhpZGVMb2FkZXIoKSB7XG4gICAgdGhpcy5lbGVtZW50LnJlbW92ZUNsYXNzKCd0MnItbG9hZGluZycpXG4gIH1cbn1cblxuY2xhc3MgVG9nZ2xSZXBvcnQge1xuICByZWFkb25seSBlbGVtZW50OiBKUXVlcnk8SFRNTEVsZW1lbnQ+XG4gIHJlYWRvbmx5IGNoZWNrQWxsOiBKUXVlcnk8SFRNTEVsZW1lbnQ+XG4gIHByaXZhdGUgZmlsdGVyRm9ybTogRmlsdGVyRm9ybVxuICBwcml2YXRlIHJlZG1pbmVBUEk6IFJlZG1pbmVBUElTZXJ2aWNlXG5cbiAgcHVibGljIGNvbnN0cnVjdG9yKGVsZW1lbnQ6IEhUTUxFbGVtZW50LCBmaWx0ZXJGb3JtOiBGaWx0ZXJGb3JtLCByZWRtaW5lQVBJOiBSZWRtaW5lQVBJU2VydmljZSkge1xuICAgIGNvbnN0IHRoYXQgPSB0aGlzXG4gICAgdGhpcy5lbGVtZW50ID0gJChlbGVtZW50KVxuICAgIHRoaXMuY2hlY2tBbGwgPSB0aGlzLmVsZW1lbnQuZmluZCgnaW5wdXQuY2hlY2stYWxsJylcbiAgICB0aGlzLmZpbHRlckZvcm0gPSBmaWx0ZXJGb3JtXG4gICAgdGhpcy5yZWRtaW5lQVBJID0gcmVkbWluZUFQSVxuXG4gICAgdGhpcy5maWx0ZXJGb3JtLmV2ZW50TWFuYWdlci5vbigncG9zdFN1Ym1pdCcsIGZ1bmN0aW9uKCkge1xuICAgICAgdGhhdC51cGRhdGUoKVxuICAgIH0pXG5cbiAgICB0aGlzLmNoZWNrQWxsXG4gICAgICAub24oJ2NoYW5nZScsKCkgPT4ge1xuICAgICAgICBjb25zdCBjaGVja2VkID0gJCh0aGF0LmNoZWNrQWxsKS5wcm9wKCdjaGVja2VkJylcbiAgICAgICAgdGhhdC5lbGVtZW50LmZpbmQoJ3Rib2R5IGlucHV0LmNiLWltcG9ydDplbmFibGVkJylcbiAgICAgICAgICAucHJvcCgnY2hlY2tlZCcsIGNoZWNrZWQpXG4gICAgICAgICAgLnRyaWdnZXIoJ2NoYW5nZScpXG4gICAgICB9KVxuICB9XG5cbiAgcHVibGljIHVwZGF0ZSgpIHtcbiAgICBjb25zdCB0aGF0ID0gdGhpc1xuICAgIGNvbnN0IGZpbHRlckZvcm1WYWx1ZXMgPSB0aGlzLmZpbHRlckZvcm0uZ2V0VmFsdWVzKClcblxuICAgIHRoaXMuc2hvd0xvYWRlcigpXG4gICAgdGhpcy5tYWtlRW1wdHkoKVxuXG4gICAgLy8gRGV0ZXJtaW5lIHJlcG9ydCBkYXRlLlxuICAgIGNvbnN0IHNEYXRlID0gZmlsdGVyRm9ybVZhbHVlc1snZGF0ZSddIGFzIHN0cmluZ1xuICAgIGNvbnN0IG9EYXRlID0gZGF0ZXRpbWUuRGF0ZVRpbWUuZnJvbVN0cmluZyhzRGF0ZSlcbiAgICBjb25zdCB3b3Jrc3BhY2VJZCA9IGZpbHRlckZvcm1WYWx1ZXNbJ3RvZ2dsLXdvcmtzcGFjZS1pZCddIGFzIG51bWJlciB8IG51bGxcblxuICAgIHRoaXMudXBkYXRlTGluayhvRGF0ZSwgd29ya3NwYWNlSWQpXG5cbiAgICAvLyBVbmNoZWNrIHRoZSBcImNoZWNrIGFsbFwiIGNoZWNrYm94LlxuICAgIHRoaXMuY2hlY2tBbGxcbiAgICAgIC5wcm9wKCdjaGVja2VkJywgZmFsc2UpXG4gICAgICAuYXR0cignZGlzYWJsZWQnLCAnZGlzYWJsZWQnKVxuXG4gICAgLy8gRmV0Y2ggdGltZSBlbnRyaWVzIGZyb20gVG9nZ2wuXG4gICAgY29uc3QgcXVlcnkgPSB7XG4gICAgICBmcm9tOiBkYXRldGltZS5EYXRlVGltZS5mcm9tU3RyaW5nKHNEYXRlICsgJyAwMDowMDowMCcpLFxuICAgICAgdGlsbDogZGF0ZXRpbWUuRGF0ZVRpbWUuZnJvbVN0cmluZyhzRGF0ZSArICcgMjM6NTk6NTknKSxcbiAgICAgIHdvcmtzcGFjZUlkOiB3b3Jrc3BhY2VJZFxuICAgIH1cbiAgICB0aGlzLnJlZG1pbmVBUEkuZ2V0VG9nZ2xUaW1lRW50cmllcyhxdWVyeSwgKGVudHJpZXM6IG1vZGVscy5LZXllZFRvZ2dsVGltZUVudHJ5Q29sbGVjdGlvbikgPT4ge1xuICAgICAgbGV0IHBlbmRpbmdFbnRyaWVzRXhpc3QgPSBmYWxzZVxuXG4gICAgICAvLyBQcmVwYXJlIHJvdW5kaW5nIHJ1bGVzLlxuICAgICAgY29uc3Qgcm91bmRpbmdWYWx1ZSA9IGZpbHRlckZvcm1WYWx1ZXNbJ3JvdW5kaW5nLXZhbHVlJ10gYXMgbnVtYmVyXG4gICAgICBjb25zdCByb3VuZGluZ01ldGhvZCA9IGZpbHRlckZvcm1WYWx1ZXNbJ3JvdW5kaW5nLW1ldGhvZCddIGFzIGRhdGV0aW1lLkR1cmF0aW9uUm91bmRpbmdNZXRob2RcblxuICAgICAgLy8gVE9ETzogVXNlIGVudHJpZXMubWFwKCkgaW5zdGVhZD9cbiAgICAgIGZvciAoY29uc3Qga2V5IGluIGVudHJpZXMpIHtcbiAgICAgICAgY29uc3QgZW50cnkgPSBlbnRyaWVzW2tleV1cblxuICAgICAgICBlbnRyeS5kdXJhdGlvbiA9IG5ldyBkYXRldGltZS5EdXJhdGlvbihNYXRoLm1heCgwLCBlbnRyeS5kdXJhdGlvbiBhcyBudW1iZXIpKVxuICAgICAgICBlbnRyeS5yb3VuZGVkRHVyYXRpb24gPSBuZXcgZGF0ZXRpbWUuRHVyYXRpb24oZW50cnkuZHVyYXRpb24uc2Vjb25kcylcblxuICAgICAgICAvLyBQcmVwYXJlIHJvdW5kZWQgZHVyYXRpb24gYXMgcGVyIHJvdW5kaW5nIHJ1bGVzLlxuICAgICAgICBpZiAocm91bmRpbmdNZXRob2QgJiYgcm91bmRpbmdWYWx1ZSA+IDApIHtcbiAgICAgICAgICBlbnRyeS5yb3VuZGVkRHVyYXRpb24ucm91bmRUbyhyb3VuZGluZ1ZhbHVlLCByb3VuZGluZ01ldGhvZClcbiAgICAgICAgfVxuICAgICAgICBlbHNlIHtcbiAgICAgICAgICBlbnRyeS5yb3VuZGVkRHVyYXRpb24ucm91bmRUbygxLCBkYXRldGltZS5EdXJhdGlvblJvdW5kaW5nTWV0aG9kLlJlZ3VsYXIpXG4gICAgICAgIH1cblxuICAgICAgICBlbnRyaWVzW2tleV0gPSBlbnRyeVxuICAgICAgfVxuXG4gICAgICBpZiAoT2JqZWN0LmtleXMoZW50cmllcykubGVuZ3RoID09PSAwKSB7XG4gICAgICAgIHRoaXMuc2hvd0VtcHR5TWVzc2FnZSgpXG4gICAgICB9XG5cbiAgICAgIC8vIERpc3BsYXkgZW50cmllcyB0aGF0IGFyZSBydW5uaW5nIGF0IHRoZSBtb21lbnQuXG4gICAgICBmb3IgKGNvbnN0IGtleSBpbiBlbnRyaWVzKSB7XG4gICAgICAgIGNvbnN0IGVudHJ5ID0gZW50cmllc1trZXldO1xuICAgICAgICBpZiAoZW50cnkuc3RhdHVzID09PSAncnVubmluZycpIHtcbiAgICAgICAgICBjb25zdCAkdHIgPSByZW5kZXJlcnMucmVuZGVyVG9nZ2xSb3coZW50cnkpO1xuICAgICAgICAgIHRoYXQuZWxlbWVudC5maW5kKCd0Ym9keScpLmFwcGVuZCgkdHIpO1xuICAgICAgICAgIGRlbGV0ZSBlbnRyaWVzW2tleV07XG4gICAgICAgIH1cbiAgICAgIH1cblxuICAgICAgY29uc3Qgc0RlZmF1bHRBY3Rpdml0eUlkID0gZmlsdGVyRm9ybVZhbHVlc1snZGVmYXVsdC1hY3Rpdml0eS1pZCddXG4gICAgICAgID8gZmlsdGVyRm9ybVZhbHVlc1snZGVmYXVsdC1hY3Rpdml0eS1pZCddLnRvU3RyaW5nKCkgOiAnJ1xuXG4gICAgICAvLyBEaXNwbGF5IGVudHJpZXMgZWxpZ2libGUgZm9yIGltcG9ydC5cbiAgICAgIGZvciAoY29uc3Qga2V5IGluIGVudHJpZXMpIHtcbiAgICAgICAgY29uc3QgZW50cnkgPSBlbnRyaWVzW2tleV07XG4gICAgICAgIGlmIChlbnRyeS5zdGF0dXMgPT09ICdwZW5kaW5nJyAmJiBlbnRyeS5lcnJvcnMubGVuZ3RoID09PSAwKSB7XG4gICAgICAgICAgY29uc3QgJHRyID0gcmVuZGVyZXJzLnJlbmRlclRvZ2dsUm93KGVudHJ5KTtcbiAgICAgICAgICB0aGF0LmVsZW1lbnQuZmluZCgndGJvZHknKS5hcHBlbmQoJHRyKTtcbiAgICAgICAgICBwZW5kaW5nRW50cmllc0V4aXN0ID0gdHJ1ZVxuXG4gICAgICAgICAgJHRyLmZpbmQoJ2lucHV0W2RhdGEtcHJvcGVydHk9aG91cnNdJylcbiAgICAgICAgICAgIC5vbignaW5wdXQgY2hhbmdlJywgKCkgPT4ge1xuICAgICAgICAgICAgICB0aGF0LnVwZGF0ZVRvdGFsKClcbiAgICAgICAgICAgIH0pXG5cbiAgICAgICAgICAkdHIuZmluZCgnc2VsZWN0W2RhdGEtcHJvcGVydHk9YWN0aXZpdHlfaWRdJylcbiAgICAgICAgICAgIC5hdHRyKCdkYXRhLXNlbGVjdGVkJywgc0RlZmF1bHRBY3Rpdml0eUlkKVxuXG4gICAgICAgICAgJHRyLmZpbmQoJy5jYi1pbXBvcnQnKVxuICAgICAgICAgICAgLm9uKCdjaGFuZ2UnLCAoKSA9PiB7XG4gICAgICAgICAgICAgIHRoYXQudXBkYXRlVG90YWwoKVxuICAgICAgICAgICAgfSlcbiAgICAgICAgfVxuICAgICAgfVxuXG4gICAgICAvLyBEaXNwbGF5IGVudHJpZXMgbm90IGVsaWdpYmxlIGZvciBpbXBvcnQuXG4gICAgICBmb3IgKGNvbnN0IGtleSBpbiBlbnRyaWVzKSB7XG4gICAgICAgIGNvbnN0IGVudHJ5ID0gZW50cmllc1trZXldO1xuICAgICAgICBpZiAoZW50cnkuc3RhdHVzID09PSAncGVuZGluZycgJiYgZW50cnkuZXJyb3JzLmxlbmd0aCA+IDApIHtcbiAgICAgICAgICBjb25zdCAkdHIgPSByZW5kZXJlcnMucmVuZGVyVG9nZ2xSb3coZW50cnkpO1xuICAgICAgICAgIHRoYXQuZWxlbWVudC5maW5kKCd0Ym9keScpLmFwcGVuZCgkdHIpO1xuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIC8vIERpc3BsYXkgZW50cmllcyB3aGljaCBhcmUgYWxyZWFkeSBpbXBvcnQuXG4gICAgICBmb3IgKGNvbnN0IGtleSBpbiBlbnRyaWVzKSB7XG4gICAgICAgIGNvbnN0IGVudHJ5ID0gZW50cmllc1trZXldO1xuICAgICAgICBpZiAoZW50cnkuc3RhdHVzID09PSAnaW1wb3J0ZWQnKSB7XG4gICAgICAgICAgY29uc3QgJHRyID0gcmVuZGVyZXJzLnJlbmRlclRvZ2dsUm93KGVudHJ5KTtcbiAgICAgICAgICB0aGF0LmVsZW1lbnQuZmluZCgndGJvZHknKS5hcHBlbmQoJHRyKTtcbiAgICAgICAgfVxuICAgICAgfVxuXG4gICAgICB0aGF0LnVwZGF0ZVRvdGFsKClcbiAgICAgIHdpZGdldC5pbml0aWFsaXplKHRoYXQuZWxlbWVudFswXSlcbiAgICAgIHRoYXQuaGlkZUxvYWRlcigpXG5cbiAgICAgIGlmICghcGVuZGluZ0VudHJpZXNFeGlzdCkge1xuICAgICAgICByZXR1cm5cbiAgICAgIH1cblxuICAgICAgdGhhdC5jaGVja0FsbC5yZW1vdmVBdHRyKCdkaXNhYmxlZCcpXG5cbiAgICAgIC8vIElmIHRoZSB1cGRhdGUgd2FzIHRyaWdnZXJlZCBmcm9tIHRoZSBmaWx0ZXIgZm9ybSwgdGhlbiBmb2N1cyB0aGVcbiAgICAgIC8vIFwiY2hlY2stYWxsXCIgYnV0dG9uIHRvIGFsbG93IGVhc2llciBrZXlib2FyZCBuYXZpZ2F0aW9uLlxuICAgICAgaWYgKHRoYXQuZmlsdGVyRm9ybS5lbGVtZW50LmhhcygnOmZvY3VzJykubGVuZ3RoID4gMCkge1xuICAgICAgICB0aGF0LmNoZWNrQWxsLnRyaWdnZXIoJ2ZvY3VzJylcbiAgICAgIH1cbiAgICB9KVxuICB9XG5cbiAgLyoqXG4gICAqIFVwZGF0ZXMgdGhlIGxpbmsgdG8gdGhlIFRvZ2dsIHJlcG9ydCBwYWdlLlxuICAgKlxuICAgKiBAcGFyYW0gZGF0ZVxuICAgKiAgIFJlcG9ydCBkYXRlLlxuICAgKiBAcGFyYW0gd29ya3NwYWNlSWRcbiAgICogICBUb2dnbCB3b3Jrc3BhY2UgSUQuXG4gICAqL1xuICBwcml2YXRlIHVwZGF0ZUxpbmsoZGF0ZTogZGF0ZXRpbWUuRGF0ZVRpbWUsIHdvcmtzcGFjZUlkOiBudW1iZXIgfCBudWxsKSB7XG4gICAgd29ya3NwYWNlSWQgPSB3b3Jrc3BhY2VJZCB8fCAwXG4gICAgY29uc3QgdXJsID0gYGh0dHBzOi8vdHJhY2sudG9nZ2wuY29tL3JlcG9ydHMvc3VtbWFyeS8ke3dvcmtzcGFjZUlkfS9mcm9tLyR7ZGF0ZS50b0hUTUxEYXRlU3RyaW5nKCl9L3RvLyR7ZGF0ZS50b0hUTUxEYXRlU3RyaW5nKCl9YFxuICAgICQoJyN0b2dnbC1yZXBvcnQtbGluaycpLmF0dHIoJ2hyZWYnLCB1cmwpXG4gIH1cblxuICAvKipcbiAgICogVXBkYXRlcyB0aGUgdG90YWwgaW4gdGhlIFJlZG1pbmUgcmVwb3J0IGZvb3Rlci5cbiAgICovXG4gIHByaXZhdGUgdXBkYXRlVG90YWwoKSB7XG4gICAgY29uc3QgdG90YWwgPSBuZXcgZGF0ZXRpbWUuRHVyYXRpb24oKVxuXG4gICAgLy8gSXRlcmF0ZSBvdmVyIGFsbCByb3dzIGFuZCBhZGQgdGhlIGhvdXJzLlxuICAgIHRoaXMuZWxlbWVudC5maW5kKCd0Ym9keSB0cicpLmVhY2goZnVuY3Rpb24gKCkge1xuICAgICAgY29uc3QgJHRyID0gJCh0aGlzKVxuICAgICAgY29uc3QgZHVyID0gbmV3IGRhdGV0aW1lLkR1cmF0aW9uKClcblxuICAgICAgLy8gSWdub3JlIGVycm9uZW91cyByb3dzLlxuICAgICAgaWYgKCR0ci5oYXNDbGFzcygndDJyLWVycm9yJykpIHtcbiAgICAgICAgcmV0dXJuXG4gICAgICB9XG5cbiAgICAgIC8vIElnbm9yZSB1bmNoZWNrZWQgcm93cy5cbiAgICAgIGlmICghJHRyLmZpbmQoJy5jYi1pbXBvcnQnKS5pcygnOmNoZWNrZWQnKSkge1xuICAgICAgICByZXR1cm5cbiAgICAgIH1cblxuICAgICAgLy8gUGFyc2UgdGhlIGlucHV0IGFzIHRpbWUgYW5kIGFkZCBpdCB0byB0aGUgdG90YWwuXG4gICAgICBjb25zdCBob3VycyA9ICR0ci5maW5kKCdbZGF0YS1wcm9wZXJ0eT1cImhvdXJzXCJdJykudmFsKCkgYXMgc3RyaW5nXG4gICAgICB0cnkge1xuICAgICAgICAvLyBBc3N1bWUgdGltZSB0byBiZSBob3VycyBhbmQgbWludXRlcy5cbiAgICAgICAgZHVyLnNldEhITU0oaG91cnMpO1xuICAgICAgICB0b3RhbC5hZGQoZHVyKTtcbiAgICAgIH0gY2F0Y2goZSkge1xuICAgICAgICBjb25zb2xlLmVycm9yKGUpO1xuICAgICAgfVxuICAgIH0pXG5cbiAgICB0aGlzLmVsZW1lbnQuZmluZCgnW2RhdGEtcHJvcGVydHk9XCJ0b3RhbC1ob3Vyc1wiXScpLmh0bWwodG90YWwuYXNISE1NKCkpXG4gIH1cblxuICBwdWJsaWMgc2hvd0VtcHR5TWVzc2FnZSgpIHtcbiAgICBjb25zdCBjb2xzcGFuID0gdGhpcy5lbGVtZW50LmZpbmQoJ3RoZWFkIHRyOmZpcnN0IHRoJykubGVuZ3RoXG4gICAgY29uc3QgbWVzc2FnZSA9IHQoJ3Qyci5lcnJvci5saXN0X2VtcHR5JylcbiAgICBjb25zdCBtYXJrdXAgPSBgPHRyPjx0ZCBjb2xzcGFuPVwiJHtjb2xzcGFufVwiPiR7bWVzc2FnZX08L3RkPjwvdHI+YFxuICAgIHRoaXMuZWxlbWVudC5maW5kKCd0Ym9keScpLmh0bWwobWFya3VwKTtcbiAgfVxuXG4gIHByaXZhdGUgbWFrZUVtcHR5KCkge1xuICAgIHRoaXMuZWxlbWVudC5maW5kKCd0Ym9keScpLmh0bWwoJycpXG4gIH1cblxuICBwdWJsaWMgc2hvd0xvYWRlcigpIHtcbiAgICB0aGlzLmVsZW1lbnQuYWRkQ2xhc3MoJ3Qyci1sb2FkaW5nJylcbiAgfVxuXG4gIHB1YmxpYyBoaWRlTG9hZGVyKCkge1xuICAgIHRoaXMuZWxlbWVudC5yZW1vdmVDbGFzcygndDJyLWxvYWRpbmcnKVxuICB9XG59XG5cbmNsYXNzIEFwcGxpY2F0aW9uIHtcblxuICAvKipcbiAgICogQnJvd3NlciBzdG9yYWdlLlxuICAgKi9cbiAgcmVhZG9ubHkgbG9jYWxTdG9yYWdlOiBMb2NhbFN0b3JhZ2VcblxuICByZWFkb25seSByZWRtaW5lQVBJOiBSZWRtaW5lQVBJU2VydmljZVxuXG4gIC8qKlxuICAgKiBUaGUgZm9ybSBjb250YWluaW5nIGZpbHRlcnMgYW5kIG9wdGlvbnMuXG4gICAqL1xuICByZWFkb25seSBmaWx0ZXJGb3JtOiBGaWx0ZXJGb3JtXG5cbiAgLyoqXG4gICAqIFRoZSBmb3JtIGNvbnRhaW5pbmcgdGhlIFwiaW1wb3J0IHRvIHJlZG1pbmVcIiBidXR0b24uXG4gICAqL1xuICByZWFkb25seSBpbXBvcnRGb3JtOiBJbXBvcnRGb3JtXG5cbiAgLyoqXG4gICAqIFRoZSB0YWJsZSBjb250YWluaW5nIFJlZG1pbmUgdGltZSBlbnRyaWVzLlxuICAgKi9cbiAgcmVhZG9ubHkgcmVkbWluZVJlcG9ydDogUmVkbWluZVJlcG9ydFxuXG4gIC8qKlxuICAgKiBUaGUgdGFibGUgY29udGFpbmluZyBUb2dnbCB0aW1lIGVudHJpZXMuXG4gICAqL1xuICByZWFkb25seSB0b2dnbFJlcG9ydDogVG9nZ2xSZXBvcnRcblxuICBzdGF0aWMgX2luc3RhbmNlPzogQXBwbGljYXRpb25cblxuICBwdWJsaWMgY29uc3RydWN0b3IoXG4gICAgcmVkbWluZUFQSTogUmVkbWluZUFQSVNlcnZpY2UsXG4gICAgbG9jYWxTdG9yYWdlOiBMb2NhbFN0b3JhZ2UgfCB1bmRlZmluZWQgPSB1bmRlZmluZWQsXG4gICAgZmlsdGVyRm9ybTogRmlsdGVyRm9ybSB8IHVuZGVmaW5lZCA9IHVuZGVmaW5lZCxcbiAgICByZWRtaW5lUmVwb3J0OiBSZWRtaW5lUmVwb3J0IHwgdW5kZWZpbmVkID0gdW5kZWZpbmVkLFxuICAgIHRvZ2dsUmVwb3J0OiBUb2dnbFJlcG9ydCB8IHVuZGVmaW5lZCA9IHVuZGVmaW5lZCxcbiAgICBpbXBvcnRGb3JtOiBJbXBvcnRGb3JtIHwgdW5kZWZpbmVkID0gdW5kZWZpbmVkXG4gICkge1xuICAgIHRoaXMucmVkbWluZUFQSSA9IHJlZG1pbmVBUElcbiAgICB0aGlzLmxvY2FsU3RvcmFnZSA9IGxvY2FsU3RvcmFnZSB8fCBuZXcgTG9jYWxTdG9yYWdlKCd0b2dnbDJyZWRtaW5lLicpXG4gICAgdGhpcy5maWx0ZXJGb3JtID0gZmlsdGVyRm9ybSB8fCBuZXcgRmlsdGVyRm9ybShcbiAgICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdmaWx0ZXItZm9ybScpIGFzIEhUTUxFbGVtZW50LFxuICAgICAgdGhpcy5sb2NhbFN0b3JhZ2VcbiAgICApXG4gICAgdGhpcy5yZWRtaW5lUmVwb3J0ID0gcmVkbWluZVJlcG9ydCB8fCBuZXcgUmVkbWluZVJlcG9ydChcbiAgICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdyZWRtaW5lLXJlcG9ydCcpIGFzIEhUTUxFbGVtZW50LFxuICAgICAgdGhpcy5maWx0ZXJGb3JtLFxuICAgICAgdGhpcy5yZWRtaW5lQVBJXG4gICAgKVxuICAgIHRoaXMudG9nZ2xSZXBvcnQgPSB0b2dnbFJlcG9ydCB8fCBuZXcgVG9nZ2xSZXBvcnQoXG4gICAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndG9nZ2wtcmVwb3J0JykgYXMgSFRNTEVsZW1lbnQsXG4gICAgICB0aGlzLmZpbHRlckZvcm0sXG4gICAgICB0aGlzLnJlZG1pbmVBUElcbiAgICApXG4gICAgdGhpcy5pbXBvcnRGb3JtID0gaW1wb3J0Rm9ybSB8fCBuZXcgSW1wb3J0Rm9ybShcbiAgICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdpbXBvcnQtZm9ybScpIGFzIEhUTUxFbGVtZW50LFxuICAgICAgdGhpcy5maWx0ZXJGb3JtLFxuICAgICAgdGhpcy5yZWRtaW5lQVBJLFxuICAgICAgdGhpcy5yZWRtaW5lUmVwb3J0LFxuICAgICAgdGhpcy50b2dnbFJlcG9ydFxuICAgIClcbiAgfVxuXG4gIHN0YXRpYyBpbnN0YW5jZSgpOiBBcHBsaWNhdGlvbiB7XG4gICAgaWYgKCFBcHBsaWNhdGlvbi5faW5zdGFuY2UpIHtcbiAgICAgIEFwcGxpY2F0aW9uLl9pbnN0YW5jZSA9IG5ldyBBcHBsaWNhdGlvbihcbiAgICAgICAgbmV3IFJlZG1pbmVBUElTZXJ2aWNlKFQyUl9SRURNSU5FX0FQSV9LRVkpXG4gICAgICApXG4gICAgfVxuXG4gICAgcmV0dXJuIEFwcGxpY2F0aW9uLl9pbnN0YW5jZSBhcyBBcHBsaWNhdGlvblxuICB9XG5cbiAgcHVibGljIGluaXRpYWxpemUoKSB7XG4gICAgdGhpcy5maWx0ZXJGb3JtLnJlc2V0KHsgZGF0ZTogdXRpbHMuZ2V0RGF0ZUZyb21Mb2NhdGlvbkhhc2goKSB9KVxuICB9XG5cbn1cblxuLyoqXG4gKiBFeGVjdXRlIHRoZSBUb2dnbDJSZWRtaW5lIGFwcGxpY2F0aW9uLlxuICovXG4kKCgpID0+IHtcbiAgd2lkZ2V0LmluaXRpYWxpemUoKVxuICBBcHBsaWNhdGlvbi5pbnN0YW5jZSgpLmluaXRpYWxpemUoKVxufSlcbiJdLAogICJtYXBwaW5ncyI6ICI7QUFLTyxJQUFNLGVBQU4sTUFBbUI7QUFBQSxFQUd4QixZQUFZLFFBQWdCO0FBQzFCLFNBQUssVUFBVTtBQUVmLFFBQUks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QixJQUFJO0FBQUEsTUFDeEMsU0FBUyxlQUFlLGdCQUFnQjtBQUFBLE1BQ3hDLEtBQUs7QUFBQSxNQUNMLEtBQUs7QUFBQSxJQUNQO0FBQ0EsU0FBSyxjQUFjLGVBQWUsSUFBSTtBQUFBLE1BQ3BDLFNBQVMsZUFBZSxjQUFjO0FBQUEsTUFDdEMsS0FBSztBQUFBLE1BQ0wsS0FBSztBQUFBLElBQ1A7QUFDQSxTQUFLLGFBQWEsY0FBYyxJQUFJO0FBQUEsTUFDbEMsU0FBUyxlQUFlLGFBQWE7QUFBQSxNQUNyQyxLQUFLO0FBQUEsTUFDTCxLQUFLO0FBQUEsTUFDTCxLQUFLO0FBQUEsTUFDTCxLQUFLO0FBQUEsSUFDUDtBQUFBLEVBQ0Y7QUFBQSxFQUVBLE9BQU8sV0FBd0I7QUFDN0IsUUFBSSxDQUFDLGFBQVksV0FBVztBQUMxQixtQkFBWSxZQUFZLElBQUk7QUFBQSxRQUMxQixJQUFJLGtCQUFrQixtQkFBbUI7QUFBQSxNQUMzQztBQUFBLElBQ0Y7QUFFQSxXQUFPLGFBQVk7QUFBQSxFQUNyQjtBQUFBLEVBRU8sYUFBYTtBQUNsQixTQUFLLFdBQVcsTUFBTSxFQUFFLE1BQVksd0JBQXdCLEVBQUUsQ0FBQztBQUFBLEVBQ2pFO0FBRUY7QUFLQSxFQUFFLE1BQU07QUFDTixFQUFPLFdBQVc7QUFDbEIsY0FBWSxTQUFTLEVBQUUsV0FBVztBQUNwQyxDQUFDOyIsCiAgIm5hbWVzIjogWyJlcnJvciIsICJtZXNzYWdlIiwgIndvcmtzcGFjZXMiLCAiZSIsICJzdGF0dXNMYWJlbCIsICJtZXNzYWdlIl0KfQo=

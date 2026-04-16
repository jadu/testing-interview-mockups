"use strict";

function _typeof(o) { "@babel/helpers - typeof"; return _typeof = "function" == typeof Symbol && "symbol" == typeof Symbol.iterator ? function (o) { return typeof o; } : function (o) { return o && "function" == typeof Symbol && o.constructor === Symbol && o !== Symbol.prototype ? "symbol" : typeof o; }, _typeof(o); }
/**
* jquery-match-height 0.7.2 by @liabru
* http://brm.io/jquery-match-height/
* License: MIT
*/

;
(function (factory) {
  // eslint-disable-line no-extra-semi
  'use strict';

  if (typeof define === 'function' && define.amd) {
    // AMD
    define(['jquery'], factory);
  } else if (typeof module !== 'undefined' && module.exports) {
    // CommonJS
    module.exports = factory(require('jquery'));
  } else {
    // Global
    factory(jQuery);
  }
})(function ($) {
  /*
  *  internal
  */

  var _previousResizeWidth = -1,
    _updateTimeout = -1;

  /*
  *  _parse
  *  value parse utility function
  */

  var _parse = function _parse(value) {
    // parse value and convert NaN to 0
    return parseFloat(value) || 0;
  };

  /*
  *  _rows
  *  utility function returns array of jQuery selections representing each row
  *  (as displayed after float wrapping applied by browser)
  */

  var _rows = function _rows(elements) {
    var tolerance = 1,
      $elements = $(elements),
      lastTop = null,
      rows = [];

    // group elements by their top position
    $elements.each(function () {
      var $that = $(this),
        top = $that.offset().top - _parse($that.css('margin-top')),
        lastRow = rows.length > 0 ? rows[rows.length - 1] : null;
      if (lastRow === null) {
        // first item on the row, so just push it
        rows.push($that);
      } else {
        // if the row top is the same, add to the row group
        if (Math.floor(Math.abs(lastTop - top)) <= tolerance) {
          rows[rows.length - 1] = lastRow.add($that);
        } else {
          // otherwise start a new row group
          rows.push($that);
        }
      }

      // keep track of the last row top
      lastTop = top;
    });
    return rows;
  };

  /*
  *  _parseOptions
  *  handle plugin options
  */

  var _parseOptions = function _parseOptions(options) {
    var opts = {
      byRow: true,
      property: 'height',
      target: null,
      remove: false
    };
    if (_typeof(options) === 'object') {
      return $.extend(opts, options);
    }
    if (typeof options === 'boolean') {
      opts.byRow = options;
    } else if (options === 'remove') {
      opts.remove = true;
    }
    return opts;
  };

  /*
  *  matchHeight
  *  plugin definition
  */

  var matchHeight = $.fn.matchHeight = function (options) {
    var opts = _parseOptions(options);

    // handle remove
    if (opts.remove) {
      var that = this;

      // remove fixed height from all selected elements
      this.css(opts.property, '');

      // remove selected elements from all groups
      $.each(matchHeight._groups, function (key, group) {
        group.elements = group.elements.not(that);
      });

      // TODO: cleanup empty groups

      return this;
    }
    if (this.length <= 1 && !opts.target) {
      return this;
    }

    // keep track of this group so we can re-apply later on load and resize events
    matchHeight._groups.push({
      elements: this,
      options: opts
    });

    // match each element's height to the tallest element in the selection
    matchHeight._apply(this, opts);
    return this;
  };

  /*
  *  plugin global options
  */

  matchHeight.version = '0.7.2';
  matchHeight._groups = [];
  matchHeight._throttle = 80;
  matchHeight._maintainScroll = false;
  matchHeight._beforeUpdate = null;
  matchHeight._afterUpdate = null;
  matchHeight._rows = _rows;
  matchHeight._parse = _parse;
  matchHeight._parseOptions = _parseOptions;

  /*
  *  matchHeight._apply
  *  apply matchHeight to given elements
  */

  matchHeight._apply = function (elements, options) {
    var opts = _parseOptions(options),
      $elements = $(elements),
      rows = [$elements];

    // take note of scroll position
    var scrollTop = $(window).scrollTop(),
      htmlHeight = $('html').outerHeight(true);

    // get hidden parents
    var $hiddenParents = $elements.parents().filter(':hidden');

    // cache the original inline style
    $hiddenParents.each(function () {
      var $that = $(this);
      $that.data('style-cache', $that.attr('style'));
    });

    // temporarily must force hidden parents visible
    $hiddenParents.css('display', 'block');

    // get rows if using byRow, otherwise assume one row
    if (opts.byRow && !opts.target) {
      // must first force an arbitrary equal height so floating elements break evenly
      $elements.each(function () {
        var $that = $(this),
          display = $that.css('display');

        // temporarily force a usable display value
        if (display !== 'inline-block' && display !== 'flex' && display !== 'inline-flex') {
          display = 'block';
        }

        // cache the original inline style
        $that.data('style-cache', $that.attr('style'));
        $that.css({
          'display': display,
          'padding-top': '0',
          'padding-bottom': '0',
          'margin-top': '0',
          'margin-bottom': '0',
          'border-top-width': '0',
          'border-bottom-width': '0',
          'height': '100px',
          'overflow': 'hidden'
        });
      });

      // get the array of rows (based on element top position)
      rows = _rows($elements);

      // revert original inline styles
      $elements.each(function () {
        var $that = $(this);
        $that.attr('style', $that.data('style-cache') || '');
      });
    }
    $.each(rows, function (key, row) {
      var $row = $(row),
        targetHeight = 0;
      if (!opts.target) {
        // skip apply to rows with only one item
        if (opts.byRow && $row.length <= 1) {
          $row.css(opts.property, '');
          return;
        }

        // iterate the row and find the max height
        $row.each(function () {
          var $that = $(this),
            style = $that.attr('style'),
            display = $that.css('display');

          // temporarily force a usable display value
          if (display !== 'inline-block' && display !== 'flex' && display !== 'inline-flex') {
            display = 'block';
          }

          // ensure we get the correct actual height (and not a previously set height value)
          var css = {
            'display': display
          };
          css[opts.property] = '';
          $that.css(css);

          // find the max height (including padding, but not margin)
          if ($that.outerHeight(false) > targetHeight) {
            targetHeight = $that.outerHeight(false);
          }

          // revert styles
          if (style) {
            $that.attr('style', style);
          } else {
            $that.css('display', '');
          }
        });
      } else {
        // if target set, use the height of the target element
        targetHeight = opts.target.outerHeight(false);
      }

      // iterate the row and apply the height to all elements
      $row.each(function () {
        var $that = $(this),
          verticalPadding = 0;

        // don't apply to a target
        if (opts.target && $that.is(opts.target)) {
          return;
        }

        // handle padding and border correctly (required when not using border-box)
        if ($that.css('box-sizing') !== 'border-box') {
          verticalPadding += _parse($that.css('border-top-width')) + _parse($that.css('border-bottom-width'));
          verticalPadding += _parse($that.css('padding-top')) + _parse($that.css('padding-bottom'));
        }

        // set the height (accounting for padding and border)
        $that.css(opts.property, targetHeight - verticalPadding + 'px');
      });
    });

    // revert hidden parents
    $hiddenParents.each(function () {
      var $that = $(this);
      $that.attr('style', $that.data('style-cache') || null);
    });

    // restore scroll position if enabled
    if (matchHeight._maintainScroll) {
      $(window).scrollTop(scrollTop / htmlHeight * $('html').outerHeight(true));
    }
    return this;
  };

  /*
  *  matchHeight._applyDataApi
  *  applies matchHeight to all elements with a data-match-height attribute
  */

  matchHeight._applyDataApi = function () {
    var groups = {};

    // generate groups by their groupId set by elements using data-match-height
    $('[data-match-height], [data-mh]').each(function () {
      var $this = $(this),
        groupId = $this.attr('data-mh') || $this.attr('data-match-height');
      if (groupId in groups) {
        groups[groupId] = groups[groupId].add($this);
      } else {
        groups[groupId] = $this;
      }
    });

    // apply matchHeight to each group
    $.each(groups, function () {
      this.matchHeight(true);
    });
  };

  /*
  *  matchHeight._update
  *  updates matchHeight on all current groups with their correct options
  */

  var _update = function _update(event) {
    if (matchHeight._beforeUpdate) {
      matchHeight._beforeUpdate(event, matchHeight._groups);
    }
    $.each(matchHeight._groups, function () {
      matchHeight._apply(this.elements, this.options);
    });
    if (matchHeight._afterUpdate) {
      matchHeight._afterUpdate(event, matchHeight._groups);
    }
  };
  matchHeight._update = function (throttle, event) {
    // prevent update if fired from a resize event
    // where the viewport width hasn't actually changed
    // fixes an event looping bug in IE8
    if (event && event.type === 'resize') {
      var windowWidth = $(window).width();
      if (windowWidth === _previousResizeWidth) {
        return;
      }
      _previousResizeWidth = windowWidth;
    }

    // throttle updates
    if (!throttle) {
      _update(event);
    } else if (_updateTimeout === -1) {
      _updateTimeout = setTimeout(function () {
        _update(event);
        _updateTimeout = -1;
      }, matchHeight._throttle);
    }
  };

  /*
  *  bind events
  */

  // apply on DOM ready event
  $(matchHeight._applyDataApi);

  // use on or bind where supported
  var on = $.fn.on ? 'on' : 'bind';

  // update heights on load and resize events
  $(window)[on]('load', function (event) {
    matchHeight._update(false, event);
  });

  // throttled update heights on resize events
  $(window)[on]('resize orientationchange', function (event) {
    matchHeight._update(true, event);
  });
});;"use strict";

/*! matchMedia() polyfill - Test a CSS media type/query in JS. Authors & copyright (c) 2012: Scott Jehl, Paul Irish, Nicholas Zakas, David Knight. Dual MIT/BSD license */

window.matchMedia || (window.matchMedia = function () {
  "use strict";

  // For browsers that support matchMedium api such as IE 9 and webkit
  var styleMedia = window.styleMedia || window.media;

  // For those that don't support matchMedium
  if (!styleMedia) {
    var style = document.createElement('style'),
      script = document.getElementsByTagName('script')[0],
      info = null;
    style.type = 'text/css';
    style.id = 'matchmediajs-test';
    script.parentNode.insertBefore(style, script);

    // 'style.currentStyle' is used by IE <= 8 and 'window.getComputedStyle' for all other browsers
    info = 'getComputedStyle' in window && window.getComputedStyle(style, null) || style.currentStyle;
    styleMedia = {
      matchMedium: function matchMedium(media) {
        var text = '@media ' + media + '{ #matchmediajs-test { width: 1px; } }';

        // 'style.styleSheet' is used by IE <= 8 and 'style.textContent' for all other browsers
        if (style.styleSheet) {
          style.styleSheet.cssText = text;
        } else {
          style.textContent = text;
        }

        // Test if media query is true or false
        return info.width === '1px';
      }
    };
  }
  return function (media) {
    return {
      matches: styleMedia.matchMedium(media || 'all'),
      media: media || 'all'
    };
  };
}());;"use strict";

function _typeof(o) { "@babel/helpers - typeof"; return _typeof = "function" == typeof Symbol && "symbol" == typeof Symbol.iterator ? function (o) { return typeof o; } : function (o) { return o && "function" == typeof Symbol && o.constructor === Symbol && o !== Symbol.prototype ? "symbol" : typeof o; }, _typeof(o); }
/*!
 * Flickity PACKAGED v2.3.0
 * Touch, responsive, flickable carousels
 *
 * Licensed GPLv3 for open source use
 * or Flickity Commercial License for commercial use
 *
 * https://flickity.metafizzy.co
 * Copyright 2015-2021 Metafizzy
 */

/**
 * Bridget makes jQuery widgets
 * v2.0.1
 * MIT license
 */

/* jshint browser: true, strict: true, undef: true, unused: true */

(function (window, factory) {
  // universal module definition
  /*jshint strict: false */ /* globals define, module, require */
  if (typeof define == 'function' && define.amd) {
    // AMD
    define('jquery-bridget/jquery-bridget', ['jquery'], function (jQuery) {
      return factory(window, jQuery);
    });
  } else if ((typeof module === "undefined" ? "undefined" : _typeof(module)) == 'object' && module.exports) {
    // CommonJS
    module.exports = factory(window, require('jquery'));
  } else {
    // browser global
    window.jQueryBridget = factory(window, window.jQuery);
  }
})(window, function factory(window, jQuery) {
  'use strict';

  // ----- utils ----- //
  var arraySlice = Array.prototype.slice;

  // helper function for logging errors
  // $.error breaks jQuery chaining
  var console = window.console;
  var logError = typeof console == 'undefined' ? function () {} : function (message) {
    console.error(message);
  };

  // ----- jQueryBridget ----- //

  function jQueryBridget(namespace, PluginClass, $) {
    $ = $ || jQuery || window.jQuery;
    if (!$) {
      return;
    }

    // add option method -> $().plugin('option', {...})
    if (!PluginClass.prototype.option) {
      // option setter
      PluginClass.prototype.option = function (opts) {
        // bail out if not an object
        if (!$.isPlainObject(opts)) {
          return;
        }
        this.options = $.extend(true, this.options, opts);
      };
    }

    // make jQuery plugin
    $.fn[namespace] = function (arg0 /*, arg1 */) {
      if (typeof arg0 == 'string') {
        // method call $().plugin( 'methodName', { options } )
        // shift arguments by 1
        var args = arraySlice.call(arguments, 1);
        return methodCall(this, arg0, args);
      }
      // just $().plugin({ options })
      plainCall(this, arg0);
      return this;
    };

    // $().plugin('methodName')
    function methodCall($elems, methodName, args) {
      var returnValue;
      var pluginMethodStr = '$().' + namespace + '("' + methodName + '")';
      $elems.each(function (i, elem) {
        // get instance
        var instance = $.data(elem, namespace);
        if (!instance) {
          logError(namespace + ' not initialized. Cannot call methods, i.e. ' + pluginMethodStr);
          return;
        }
        var method = instance[methodName];
        if (!method || methodName.charAt(0) == '_') {
          logError(pluginMethodStr + ' is not a valid method');
          return;
        }

        // apply method, get return value
        var value = method.apply(instance, args);
        // set return value if value is returned, use only first value
        returnValue = returnValue === undefined ? value : returnValue;
      });
      return returnValue !== undefined ? returnValue : $elems;
    }
    function plainCall($elems, options) {
      $elems.each(function (i, elem) {
        var instance = $.data(elem, namespace);
        if (instance) {
          // set options & init
          instance.option(options);
          instance._init();
        } else {
          // initialize new instance
          instance = new PluginClass(elem, options);
          $.data(elem, namespace, instance);
        }
      });
    }
    updateJQuery($);
  }

  // ----- updateJQuery ----- //

  // set $.bridget for v1 backwards compatibility
  function updateJQuery($) {
    if (!$ || $ && $.bridget) {
      return;
    }
    $.bridget = jQueryBridget;
  }
  updateJQuery(jQuery || window.jQuery);

  // -----  ----- //

  return jQueryBridget;
});

/**
 * EvEmitter v1.1.0
 * Lil' event emitter
 * MIT License
 */

/* jshint unused: true, undef: true, strict: true */

(function (global, factory) {
  // universal module definition
  /* jshint strict: false */ /* globals define, module, window */
  if (typeof define == 'function' && define.amd) {
    // AMD - RequireJS
    define('ev-emitter/ev-emitter', factory);
  } else if ((typeof module === "undefined" ? "undefined" : _typeof(module)) == 'object' && module.exports) {
    // CommonJS - Browserify, Webpack
    module.exports = factory();
  } else {
    // Browser globals
    global.EvEmitter = factory();
  }
})(typeof window != 'undefined' ? window : void 0, function () {
  function EvEmitter() {}
  var proto = EvEmitter.prototype;
  proto.on = function (eventName, listener) {
    if (!eventName || !listener) {
      return;
    }
    // set events hash
    var events = this._events = this._events || {};
    // set listeners array
    var listeners = events[eventName] = events[eventName] || [];
    // only add once
    if (listeners.indexOf(listener) == -1) {
      listeners.push(listener);
    }
    return this;
  };
  proto.once = function (eventName, listener) {
    if (!eventName || !listener) {
      return;
    }
    // add event
    this.on(eventName, listener);
    // set once flag
    // set onceEvents hash
    var onceEvents = this._onceEvents = this._onceEvents || {};
    // set onceListeners object
    var onceListeners = onceEvents[eventName] = onceEvents[eventName] || {};
    // set flag
    onceListeners[listener] = true;
    return this;
  };
  proto.off = function (eventName, listener) {
    var listeners = this._events && this._events[eventName];
    if (!listeners || !listeners.length) {
      return;
    }
    var index = listeners.indexOf(listener);
    if (index != -1) {
      listeners.splice(index, 1);
    }
    return this;
  };
  proto.emitEvent = function (eventName, args) {
    var listeners = this._events && this._events[eventName];
    if (!listeners || !listeners.length) {
      return;
    }
    // copy over to avoid interference if .off() in listener
    listeners = listeners.slice(0);
    args = args || [];
    // once stuff
    var onceListeners = this._onceEvents && this._onceEvents[eventName];
    for (var i = 0; i < listeners.length; i++) {
      var listener = listeners[i];
      var isOnce = onceListeners && onceListeners[listener];
      if (isOnce) {
        // remove listener
        // remove before trigger to prevent recursion
        this.off(eventName, listener);
        // unset once flag
        delete onceListeners[listener];
      }
      // trigger listener
      listener.apply(this, args);
    }
    return this;
  };
  proto.allOff = function () {
    delete this._events;
    delete this._onceEvents;
  };
  return EvEmitter;
});

/*!
 * getSize v2.0.3
 * measure size of elements
 * MIT license
 */

/* jshint browser: true, strict: true, undef: true, unused: true */
/* globals console: false */

(function (window, factory) {
  /* jshint strict: false */ /* globals define, module */
  if (typeof define == 'function' && define.amd) {
    // AMD
    define('get-size/get-size', factory);
  } else if ((typeof module === "undefined" ? "undefined" : _typeof(module)) == 'object' && module.exports) {
    // CommonJS
    module.exports = factory();
  } else {
    // browser global
    window.getSize = factory();
  }
})(window, function factory() {
  'use strict';

  // -------------------------- helpers -------------------------- //

  // get a number from a string, not a percentage
  function getStyleSize(value) {
    var num = parseFloat(value);
    // not a percent like '100%', and a number
    var isValid = value.indexOf('%') == -1 && !isNaN(num);
    return isValid && num;
  }
  function noop() {}
  var logError = typeof console == 'undefined' ? noop : function (message) {
    console.error(message);
  };

  // -------------------------- measurements -------------------------- //

  var measurements = ['paddingLeft', 'paddingRight', 'paddingTop', 'paddingBottom', 'marginLeft', 'marginRight', 'marginTop', 'marginBottom', 'borderLeftWidth', 'borderRightWidth', 'borderTopWidth', 'borderBottomWidth'];
  var measurementsLength = measurements.length;
  function getZeroSize() {
    var size = {
      width: 0,
      height: 0,
      innerWidth: 0,
      innerHeight: 0,
      outerWidth: 0,
      outerHeight: 0
    };
    for (var i = 0; i < measurementsLength; i++) {
      var measurement = measurements[i];
      size[measurement] = 0;
    }
    return size;
  }

  // -------------------------- getStyle -------------------------- //

  /**
   * getStyle, get style of element, check for Firefox bug
   * https://bugzilla.mozilla.org/show_bug.cgi?id=548397
   */
  function getStyle(elem) {
    var style = getComputedStyle(elem);
    if (!style) {
      logError('Style returned ' + style + '. Are you running this code in a hidden iframe on Firefox? ' + 'See https://bit.ly/getsizebug1');
    }
    return style;
  }

  // -------------------------- setup -------------------------- //

  var isSetup = false;
  var isBoxSizeOuter;

  /**
   * setup
   * check isBoxSizerOuter
   * do on first getSize() rather than on page load for Firefox bug
   */
  function setup() {
    // setup once
    if (isSetup) {
      return;
    }
    isSetup = true;

    // -------------------------- box sizing -------------------------- //

    /**
     * Chrome & Safari measure the outer-width on style.width on border-box elems
     * IE11 & Firefox<29 measures the inner-width
     */
    var div = document.createElement('div');
    div.style.width = '200px';
    div.style.padding = '1px 2px 3px 4px';
    div.style.borderStyle = 'solid';
    div.style.borderWidth = '1px 2px 3px 4px';
    div.style.boxSizing = 'border-box';
    var body = document.body || document.documentElement;
    body.appendChild(div);
    var style = getStyle(div);
    // round value for browser zoom. desandro/masonry#928
    isBoxSizeOuter = Math.round(getStyleSize(style.width)) == 200;
    getSize.isBoxSizeOuter = isBoxSizeOuter;
    body.removeChild(div);
  }

  // -------------------------- getSize -------------------------- //

  function getSize(elem) {
    setup();

    // use querySeletor if elem is string
    if (typeof elem == 'string') {
      elem = document.querySelector(elem);
    }

    // do not proceed on non-objects
    if (!elem || _typeof(elem) != 'object' || !elem.nodeType) {
      return;
    }
    var style = getStyle(elem);

    // if hidden, everything is 0
    if (style.display == 'none') {
      return getZeroSize();
    }
    var size = {};
    size.width = elem.offsetWidth;
    size.height = elem.offsetHeight;
    var isBorderBox = size.isBorderBox = style.boxSizing == 'border-box';

    // get all measurements
    for (var i = 0; i < measurementsLength; i++) {
      var measurement = measurements[i];
      var value = style[measurement];
      var num = parseFloat(value);
      // any 'auto', 'medium' value will be 0
      size[measurement] = !isNaN(num) ? num : 0;
    }
    var paddingWidth = size.paddingLeft + size.paddingRight;
    var paddingHeight = size.paddingTop + size.paddingBottom;
    var marginWidth = size.marginLeft + size.marginRight;
    var marginHeight = size.marginTop + size.marginBottom;
    var borderWidth = size.borderLeftWidth + size.borderRightWidth;
    var borderHeight = size.borderTopWidth + size.borderBottomWidth;
    var isBorderBoxSizeOuter = isBorderBox && isBoxSizeOuter;

    // overwrite width and height if we can get it from style
    var styleWidth = getStyleSize(style.width);
    if (styleWidth !== false) {
      size.width = styleWidth + (
      // add padding and border unless it's already including it
      isBorderBoxSizeOuter ? 0 : paddingWidth + borderWidth);
    }
    var styleHeight = getStyleSize(style.height);
    if (styleHeight !== false) {
      size.height = styleHeight + (
      // add padding and border unless it's already including it
      isBorderBoxSizeOuter ? 0 : paddingHeight + borderHeight);
    }
    size.innerWidth = size.width - (paddingWidth + borderWidth);
    size.innerHeight = size.height - (paddingHeight + borderHeight);
    size.outerWidth = size.width + marginWidth;
    size.outerHeight = size.height + marginHeight;
    return size;
  }
  return getSize;
});

/**
 * matchesSelector v2.0.2
 * matchesSelector( element, '.selector' )
 * MIT license
 */

/*jshint browser: true, strict: true, undef: true, unused: true */

(function (window, factory) {
  /*global define: false, module: false */
  'use strict';

  // universal module definition
  if (typeof define == 'function' && define.amd) {
    // AMD
    define('desandro-matches-selector/matches-selector', factory);
  } else if ((typeof module === "undefined" ? "undefined" : _typeof(module)) == 'object' && module.exports) {
    // CommonJS
    module.exports = factory();
  } else {
    // browser global
    window.matchesSelector = factory();
  }
})(window, function factory() {
  'use strict';

  var matchesMethod = function () {
    var ElemProto = window.Element.prototype;
    // check for the standard method name first
    if (ElemProto.matches) {
      return 'matches';
    }
    // check un-prefixed
    if (ElemProto.matchesSelector) {
      return 'matchesSelector';
    }
    // check vendor prefixes
    var prefixes = ['webkit', 'moz', 'ms', 'o'];
    for (var i = 0; i < prefixes.length; i++) {
      var prefix = prefixes[i];
      var method = prefix + 'MatchesSelector';
      if (ElemProto[method]) {
        return method;
      }
    }
  }();
  return function matchesSelector(elem, selector) {
    return elem[matchesMethod](selector);
  };
});

/**
 * Fizzy UI utils v2.0.7
 * MIT license
 */

/*jshint browser: true, undef: true, unused: true, strict: true */

(function (window, factory) {
  // universal module definition
  /*jshint strict: false */ /*globals define, module, require */

  if (typeof define == 'function' && define.amd) {
    // AMD
    define('fizzy-ui-utils/utils', ['desandro-matches-selector/matches-selector'], function (matchesSelector) {
      return factory(window, matchesSelector);
    });
  } else if ((typeof module === "undefined" ? "undefined" : _typeof(module)) == 'object' && module.exports) {
    // CommonJS
    module.exports = factory(window, require('desandro-matches-selector'));
  } else {
    // browser global
    window.fizzyUIUtils = factory(window, window.matchesSelector);
  }
})(window, function factory(window, matchesSelector) {
  var utils = {};

  // ----- extend ----- //

  // extends objects
  utils.extend = function (a, b) {
    for (var prop in b) {
      a[prop] = b[prop];
    }
    return a;
  };

  // ----- modulo ----- //

  utils.modulo = function (num, div) {
    return (num % div + div) % div;
  };

  // ----- makeArray ----- //

  var arraySlice = Array.prototype.slice;

  // turn element or nodeList into an array
  utils.makeArray = function (obj) {
    if (Array.isArray(obj)) {
      // use object if already an array
      return obj;
    }
    // return empty array if undefined or null. #6
    if (obj === null || obj === undefined) {
      return [];
    }
    var isArrayLike = _typeof(obj) == 'object' && typeof obj.length == 'number';
    if (isArrayLike) {
      // convert nodeList to array
      return arraySlice.call(obj);
    }

    // array of single index
    return [obj];
  };

  // ----- removeFrom ----- //

  utils.removeFrom = function (ary, obj) {
    var index = ary.indexOf(obj);
    if (index != -1) {
      ary.splice(index, 1);
    }
  };

  // ----- getParent ----- //

  utils.getParent = function (elem, selector) {
    while (elem.parentNode && elem != document.body) {
      elem = elem.parentNode;
      if (matchesSelector(elem, selector)) {
        return elem;
      }
    }
  };

  // ----- getQueryElement ----- //

  // use element as selector string
  utils.getQueryElement = function (elem) {
    if (typeof elem == 'string') {
      return document.querySelector(elem);
    }
    return elem;
  };

  // ----- handleEvent ----- //

  // enable .ontype to trigger from .addEventListener( elem, 'type' )
  utils.handleEvent = function (event) {
    var method = 'on' + event.type;
    if (this[method]) {
      this[method](event);
    }
  };

  // ----- filterFindElements ----- //

  utils.filterFindElements = function (elems, selector) {
    // make array of elems
    elems = utils.makeArray(elems);
    var ffElems = [];
    elems.forEach(function (elem) {
      // check that elem is an actual element
      if (!(elem instanceof HTMLElement)) {
        return;
      }
      // add elem if no selector
      if (!selector) {
        ffElems.push(elem);
        return;
      }
      // filter & find items if we have a selector
      // filter
      if (matchesSelector(elem, selector)) {
        ffElems.push(elem);
      }
      // find children
      var childElems = elem.querySelectorAll(selector);
      // concat childElems to filterFound array
      for (var i = 0; i < childElems.length; i++) {
        ffElems.push(childElems[i]);
      }
    });
    return ffElems;
  };

  // ----- debounceMethod ----- //

  utils.debounceMethod = function (_class, methodName, threshold) {
    threshold = threshold || 100;
    // original method
    var method = _class.prototype[methodName];
    var timeoutName = methodName + 'Timeout';
    _class.prototype[methodName] = function () {
      var timeout = this[timeoutName];
      clearTimeout(timeout);
      var args = arguments;
      var _this = this;
      this[timeoutName] = setTimeout(function () {
        method.apply(_this, args);
        delete _this[timeoutName];
      }, threshold);
    };
  };

  // ----- docReady ----- //

  utils.docReady = function (callback) {
    var readyState = document.readyState;
    if (readyState == 'complete' || readyState == 'interactive') {
      // do async to allow for other scripts to run. metafizzy/flickity#441
      setTimeout(callback);
    } else {
      document.addEventListener('DOMContentLoaded', callback);
    }
  };

  // ----- htmlInit ----- //

  // http://jamesroberts.name/blog/2010/02/22/string-functions-for-javascript-trim-to-camel-case-to-dashed-and-to-underscore/
  utils.toDashed = function (str) {
    return str.replace(/(.)([A-Z])/g, function (match, $1, $2) {
      return $1 + '-' + $2;
    }).toLowerCase();
  };
  var console = window.console;
  /**
   * allow user to initialize classes via [data-namespace] or .js-namespace class
   * htmlInit( Widget, 'widgetName' )
   * options are parsed from data-namespace-options
   */
  utils.htmlInit = function (WidgetClass, namespace) {
    utils.docReady(function () {
      var dashedNamespace = utils.toDashed(namespace);
      var dataAttr = 'data-' + dashedNamespace;
      var dataAttrElems = document.querySelectorAll('[' + dataAttr + ']');
      var jsDashElems = document.querySelectorAll('.js-' + dashedNamespace);
      var elems = utils.makeArray(dataAttrElems).concat(utils.makeArray(jsDashElems));
      var dataOptionsAttr = dataAttr + '-options';
      var jQuery = window.jQuery;
      elems.forEach(function (elem) {
        var attr = elem.getAttribute(dataAttr) || elem.getAttribute(dataOptionsAttr);
        var options;
        try {
          options = attr && JSON.parse(attr);
        } catch (error) {
          // log error, do not initialize
          if (console) {
            console.error('Error parsing ' + dataAttr + ' on ' + elem.className + ': ' + error);
          }
          return;
        }
        // initialize
        var instance = new WidgetClass(elem, options);
        // make available via $().data('namespace')
        if (jQuery) {
          jQuery.data(elem, namespace, instance);
        }
      });
    });
  };

  // -----  ----- //

  return utils;
});

// Flickity.Cell
(function (window, factory) {
  // universal module definition
  if (typeof define == 'function' && define.amd) {
    // AMD
    define('flickity/js/cell', ['get-size/get-size'], function (getSize) {
      return factory(window, getSize);
    });
  } else if ((typeof module === "undefined" ? "undefined" : _typeof(module)) == 'object' && module.exports) {
    // CommonJS
    module.exports = factory(window, require('get-size'));
  } else {
    // browser global
    window.Flickity = window.Flickity || {};
    window.Flickity.Cell = factory(window, window.getSize);
  }
})(window, function factory(window, getSize) {
  function Cell(elem, parent) {
    this.element = elem;
    this.parent = parent;
    this.create();
  }
  var proto = Cell.prototype;
  proto.create = function () {
    this.element.style.position = 'absolute';
    this.element.setAttribute('aria-hidden', 'true');
    this.x = 0;
    this.shift = 0;
    this.element.style[this.parent.originSide] = 0;
  };
  proto.destroy = function () {
    // reset style
    this.unselect();
    this.element.style.position = '';
    var side = this.parent.originSide;
    this.element.style[side] = '';
    this.element.style.transform = '';
    this.element.removeAttribute('aria-hidden');
  };
  proto.getSize = function () {
    this.size = getSize(this.element);
  };
  proto.setPosition = function (x) {
    this.x = x;
    this.updateTarget();
    this.renderPosition(x);
  };

  // setDefaultTarget v1 method, backwards compatibility, remove in v3
  proto.updateTarget = proto.setDefaultTarget = function () {
    var marginProperty = this.parent.originSide == 'left' ? 'marginLeft' : 'marginRight';
    this.target = this.x + this.size[marginProperty] + this.size.width * this.parent.cellAlign;
  };
  proto.renderPosition = function (x) {
    // render position of cell with in slider
    var sideOffset = this.parent.originSide === 'left' ? 1 : -1;
    var adjustedX = this.parent.options.percentPosition ? x * sideOffset * (this.parent.size.innerWidth / this.size.width) : x * sideOffset;
    this.element.style.transform = 'translateX(' + this.parent.getPositionValue(adjustedX) + ')';
  };
  proto.select = function () {
    this.element.classList.add('is-selected');
    this.element.removeAttribute('aria-hidden');
  };
  proto.unselect = function () {
    this.element.classList.remove('is-selected');
    this.element.setAttribute('aria-hidden', 'true');
  };

  /**
   * @param {Integer} shift - 0, 1, or -1
   */
  proto.wrapShift = function (shift) {
    this.shift = shift;
    this.renderPosition(this.x + this.parent.slideableWidth * shift);
  };
  proto.remove = function () {
    this.element.parentNode.removeChild(this.element);
  };
  return Cell;
});

// slide
(function (window, factory) {
  // universal module definition
  if (typeof define == 'function' && define.amd) {
    // AMD
    define('flickity/js/slide', factory);
  } else if ((typeof module === "undefined" ? "undefined" : _typeof(module)) == 'object' && module.exports) {
    // CommonJS
    module.exports = factory();
  } else {
    // browser global
    window.Flickity = window.Flickity || {};
    window.Flickity.Slide = factory();
  }
})(window, function factory() {
  'use strict';

  function Slide(parent) {
    this.parent = parent;
    this.isOriginLeft = parent.originSide == 'left';
    this.cells = [];
    this.outerWidth = 0;
    this.height = 0;
  }
  var proto = Slide.prototype;
  proto.addCell = function (cell) {
    this.cells.push(cell);
    this.outerWidth += cell.size.outerWidth;
    this.height = Math.max(cell.size.outerHeight, this.height);
    // first cell stuff
    if (this.cells.length == 1) {
      this.x = cell.x; // x comes from first cell
      var beginMargin = this.isOriginLeft ? 'marginLeft' : 'marginRight';
      this.firstMargin = cell.size[beginMargin];
    }
  };
  proto.updateTarget = function () {
    var endMargin = this.isOriginLeft ? 'marginRight' : 'marginLeft';
    var lastCell = this.getLastCell();
    var lastMargin = lastCell ? lastCell.size[endMargin] : 0;
    var slideWidth = this.outerWidth - (this.firstMargin + lastMargin);
    this.target = this.x + this.firstMargin + slideWidth * this.parent.cellAlign;
  };
  proto.getLastCell = function () {
    return this.cells[this.cells.length - 1];
  };
  proto.select = function () {
    this.cells.forEach(function (cell) {
      cell.select();
    });
  };
  proto.unselect = function () {
    this.cells.forEach(function (cell) {
      cell.unselect();
    });
  };
  proto.getCellElements = function () {
    return this.cells.map(function (cell) {
      return cell.element;
    });
  };
  return Slide;
});

// animate
(function (window, factory) {
  // universal module definition
  if (typeof define == 'function' && define.amd) {
    // AMD
    define('flickity/js/animate', ['fizzy-ui-utils/utils'], function (utils) {
      return factory(window, utils);
    });
  } else if ((typeof module === "undefined" ? "undefined" : _typeof(module)) == 'object' && module.exports) {
    // CommonJS
    module.exports = factory(window, require('fizzy-ui-utils'));
  } else {
    // browser global
    window.Flickity = window.Flickity || {};
    window.Flickity.animatePrototype = factory(window, window.fizzyUIUtils);
  }
})(window, function factory(window, utils) {
  // -------------------------- animate -------------------------- //

  var proto = {};
  proto.startAnimation = function () {
    if (this.isAnimating) {
      return;
    }
    this.isAnimating = true;
    this.restingFrames = 0;
    this.animate();
  };
  proto.animate = function () {
    this.applyDragForce();
    this.applySelectedAttraction();
    var previousX = this.x;
    this.integratePhysics();
    this.positionSlider();
    this.settle(previousX);
    // animate next frame
    if (this.isAnimating) {
      var _this = this;
      requestAnimationFrame(function animateFrame() {
        _this.animate();
      });
    }
  };
  proto.positionSlider = function () {
    var x = this.x;
    // wrap position around
    if (this.options.wrapAround && this.cells.length > 1) {
      x = utils.modulo(x, this.slideableWidth);
      x -= this.slideableWidth;
      this.shiftWrapCells(x);
    }
    this.setTranslateX(x, this.isAnimating);
    this.dispatchScrollEvent();
  };
  proto.setTranslateX = function (x, is3d) {
    x += this.cursorPosition;
    // reverse if right-to-left and using transform
    x = this.options.rightToLeft ? -x : x;
    var translateX = this.getPositionValue(x);
    // use 3D transforms for hardware acceleration on iOS
    // but use 2D when settled, for better font-rendering
    this.slider.style.transform = is3d ? 'translate3d(' + translateX + ',0,0)' : 'translateX(' + translateX + ')';
  };
  proto.dispatchScrollEvent = function () {
    var firstSlide = this.slides[0];
    if (!firstSlide) {
      return;
    }
    var positionX = -this.x - firstSlide.target;
    var progress = positionX / this.slidesWidth;
    this.dispatchEvent('scroll', null, [progress, positionX]);
  };
  proto.positionSliderAtSelected = function () {
    if (!this.cells.length) {
      return;
    }
    this.x = -this.selectedSlide.target;
    this.velocity = 0; // stop wobble
    this.positionSlider();
  };
  proto.getPositionValue = function (position) {
    if (this.options.percentPosition) {
      // percent position, round to 2 digits, like 12.34%
      return Math.round(position / this.size.innerWidth * 10000) * 0.01 + '%';
    } else {
      // pixel positioning
      return Math.round(position) + 'px';
    }
  };
  proto.settle = function (previousX) {
    // keep track of frames where x hasn't moved
    var isResting = !this.isPointerDown && Math.round(this.x * 100) == Math.round(previousX * 100);
    if (isResting) {
      this.restingFrames++;
    }
    // stop animating if resting for 3 or more frames
    if (this.restingFrames > 2) {
      this.isAnimating = false;
      delete this.isFreeScrolling;
      // render position with translateX when settled
      this.positionSlider();
      this.dispatchEvent('settle', null, [this.selectedIndex]);
    }
  };
  proto.shiftWrapCells = function (x) {
    // shift before cells
    var beforeGap = this.cursorPosition + x;
    this._shiftCells(this.beforeShiftCells, beforeGap, -1);
    // shift after cells
    var afterGap = this.size.innerWidth - (x + this.slideableWidth + this.cursorPosition);
    this._shiftCells(this.afterShiftCells, afterGap, 1);
  };
  proto._shiftCells = function (cells, gap, shift) {
    for (var i = 0; i < cells.length; i++) {
      var cell = cells[i];
      var cellShift = gap > 0 ? shift : 0;
      cell.wrapShift(cellShift);
      gap -= cell.size.outerWidth;
    }
  };
  proto._unshiftCells = function (cells) {
    if (!cells || !cells.length) {
      return;
    }
    for (var i = 0; i < cells.length; i++) {
      cells[i].wrapShift(0);
    }
  };

  // -------------------------- physics -------------------------- //

  proto.integratePhysics = function () {
    this.x += this.velocity;
    this.velocity *= this.getFrictionFactor();
  };
  proto.applyForce = function (force) {
    this.velocity += force;
  };
  proto.getFrictionFactor = function () {
    return 1 - this.options[this.isFreeScrolling ? 'freeScrollFriction' : 'friction'];
  };
  proto.getRestingPosition = function () {
    // my thanks to Steven Wittens, who simplified this math greatly
    return this.x + this.velocity / (1 - this.getFrictionFactor());
  };
  proto.applyDragForce = function () {
    if (!this.isDraggable || !this.isPointerDown) {
      return;
    }
    // change the position to drag position by applying force
    var dragVelocity = this.dragX - this.x;
    var dragForce = dragVelocity - this.velocity;
    this.applyForce(dragForce);
  };
  proto.applySelectedAttraction = function () {
    // do not attract if pointer down or no slides
    var dragDown = this.isDraggable && this.isPointerDown;
    if (dragDown || this.isFreeScrolling || !this.slides.length) {
      return;
    }
    var distance = this.selectedSlide.target * -1 - this.x;
    var force = distance * this.options.selectedAttraction;
    this.applyForce(force);
  };
  return proto;
});

// Flickity main
/* eslint-disable max-params */
(function (window, factory) {
  // universal module definition
  if (typeof define == 'function' && define.amd) {
    // AMD
    define('flickity/js/flickity', ['ev-emitter/ev-emitter', 'get-size/get-size', 'fizzy-ui-utils/utils', './cell', './slide', './animate'], function (EvEmitter, getSize, utils, Cell, Slide, animatePrototype) {
      return factory(window, EvEmitter, getSize, utils, Cell, Slide, animatePrototype);
    });
  } else if ((typeof module === "undefined" ? "undefined" : _typeof(module)) == 'object' && module.exports) {
    // CommonJS
    module.exports = factory(window, require('ev-emitter'), require('get-size'), require('fizzy-ui-utils'), require('./cell'), require('./slide'), require('./animate'));
  } else {
    // browser global
    var _Flickity = window.Flickity;
    window.Flickity = factory(window, window.EvEmitter, window.getSize, window.fizzyUIUtils, _Flickity.Cell, _Flickity.Slide, _Flickity.animatePrototype);
  }
})(window, function factory(window, EvEmitter, getSize, utils, Cell, Slide, animatePrototype) {
  /* eslint-enable max-params */

  // vars
  var jQuery = window.jQuery;
  var getComputedStyle = window.getComputedStyle;
  var console = window.console;
  function moveElements(elems, toElem) {
    elems = utils.makeArray(elems);
    while (elems.length) {
      toElem.appendChild(elems.shift());
    }
  }

  // -------------------------- Flickity -------------------------- //

  // globally unique identifiers
  var GUID = 0;
  // internal store of all Flickity intances
  var instances = {};
  function Flickity(element, options) {
    var queryElement = utils.getQueryElement(element);
    if (!queryElement) {
      if (console) {
        console.error('Bad element for Flickity: ' + (queryElement || element));
      }
      return;
    }
    this.element = queryElement;
    // do not initialize twice on same element
    if (this.element.flickityGUID) {
      var instance = instances[this.element.flickityGUID];
      if (instance) instance.option(options);
      return instance;
    }

    // add jQuery
    if (jQuery) {
      this.$element = jQuery(this.element);
    }
    // options
    this.options = utils.extend({}, this.constructor.defaults);
    this.option(options);

    // kick things off
    this._create();
  }
  Flickity.defaults = {
    accessibility: true,
    // adaptiveHeight: false,
    cellAlign: 'center',
    // cellSelector: undefined,
    // contain: false,
    freeScrollFriction: 0.075,
    // friction when free-scrolling
    friction: 0.28,
    // friction when selecting
    namespaceJQueryEvents: true,
    // initialIndex: 0,
    percentPosition: true,
    resize: true,
    selectedAttraction: 0.025,
    setGallerySize: true
    // watchCSS: false,
    // wrapAround: false
  };

  // hash of methods triggered on _create()
  Flickity.createMethods = [];
  var proto = Flickity.prototype;
  // inherit EventEmitter
  utils.extend(proto, EvEmitter.prototype);
  proto._create = function () {
    // add id for Flickity.data
    var id = this.guid = ++GUID;
    this.element.flickityGUID = id; // expando
    instances[id] = this; // associate via id
    // initial properties
    this.selectedIndex = 0;
    // how many frames slider has been in same position
    this.restingFrames = 0;
    // initial physics properties
    this.x = 0;
    this.velocity = 0;
    this.originSide = this.options.rightToLeft ? 'right' : 'left';
    // create viewport & slider
    this.viewport = document.createElement('div');
    this.viewport.className = 'flickity-viewport';
    this._createSlider();
    if (this.options.resize || this.options.watchCSS) {
      window.addEventListener('resize', this);
    }

    // add listeners from on option
    for (var eventName in this.options.on) {
      var listener = this.options.on[eventName];
      this.on(eventName, listener);
    }
    Flickity.createMethods.forEach(function (method) {
      this[method]();
    }, this);
    if (this.options.watchCSS) {
      this.watchCSS();
    } else {
      this.activate();
    }
  };

  /**
   * set options
   * @param {Object} opts - options to extend
   */
  proto.option = function (opts) {
    utils.extend(this.options, opts);
  };
  proto.activate = function () {
    if (this.isActive) {
      return;
    }
    this.isActive = true;
    this.element.classList.add('flickity-enabled');
    if (this.options.rightToLeft) {
      this.element.classList.add('flickity-rtl');
    }
    this.getSize();
    // move initial cell elements so they can be loaded as cells
    var cellElems = this._filterFindCellElements(this.element.children);
    moveElements(cellElems, this.slider);
    this.viewport.appendChild(this.slider);
    this.element.appendChild(this.viewport);
    // get cells from children
    this.reloadCells();
    if (this.options.accessibility) {
      // allow element to focusable
      this.element.tabIndex = 0;
      // listen for key presses
      this.element.addEventListener('keydown', this);
    }
    this.emitEvent('activate');
    this.selectInitialIndex();
    // flag for initial activation, for using initialIndex
    this.isInitActivated = true;
    // ready event. #493
    this.dispatchEvent('ready');
  };

  // slider positions the cells
  proto._createSlider = function () {
    // slider element does all the positioning
    var slider = document.createElement('div');
    slider.className = 'flickity-slider';
    slider.style[this.originSide] = 0;
    this.slider = slider;
  };
  proto._filterFindCellElements = function (elems) {
    return utils.filterFindElements(elems, this.options.cellSelector);
  };

  // goes through all children
  proto.reloadCells = function () {
    // collection of item elements
    this.cells = this._makeCells(this.slider.children);
    this.positionCells();
    this._getWrapShiftCells();
    this.setGallerySize();
  };

  /**
   * turn elements into Flickity.Cells
   * @param {[Array, NodeList, HTMLElement]} elems - elements to make into cells
   * @returns {Array} items - collection of new Flickity Cells
   */
  proto._makeCells = function (elems) {
    var cellElems = this._filterFindCellElements(elems);

    // create new Flickity for collection
    var cells = cellElems.map(function (cellElem) {
      return new Cell(cellElem, this);
    }, this);
    return cells;
  };
  proto.getLastCell = function () {
    return this.cells[this.cells.length - 1];
  };
  proto.getLastSlide = function () {
    return this.slides[this.slides.length - 1];
  };

  // positions all cells
  proto.positionCells = function () {
    // size all cells
    this._sizeCells(this.cells);
    // position all cells
    this._positionCells(0);
  };

  /**
   * position certain cells
   * @param {Integer} index - which cell to start with
   */
  proto._positionCells = function (index) {
    index = index || 0;
    // also measure maxCellHeight
    // start 0 if positioning all cells
    this.maxCellHeight = index ? this.maxCellHeight || 0 : 0;
    var cellX = 0;
    // get cellX
    if (index > 0) {
      var startCell = this.cells[index - 1];
      cellX = startCell.x + startCell.size.outerWidth;
    }
    var len = this.cells.length;
    for (var i = index; i < len; i++) {
      var cell = this.cells[i];
      cell.setPosition(cellX);
      cellX += cell.size.outerWidth;
      this.maxCellHeight = Math.max(cell.size.outerHeight, this.maxCellHeight);
    }
    // keep track of cellX for wrap-around
    this.slideableWidth = cellX;
    // slides
    this.updateSlides();
    // contain slides target
    this._containSlides();
    // update slidesWidth
    this.slidesWidth = len ? this.getLastSlide().target - this.slides[0].target : 0;
  };

  /**
   * cell.getSize() on multiple cells
   * @param {Array} cells - cells to size
   */
  proto._sizeCells = function (cells) {
    cells.forEach(function (cell) {
      cell.getSize();
    });
  };

  // --------------------------  -------------------------- //

  proto.updateSlides = function () {
    this.slides = [];
    if (!this.cells.length) {
      return;
    }
    var slide = new Slide(this);
    this.slides.push(slide);
    var isOriginLeft = this.originSide == 'left';
    var nextMargin = isOriginLeft ? 'marginRight' : 'marginLeft';
    var canCellFit = this._getCanCellFit();
    this.cells.forEach(function (cell, i) {
      // just add cell if first cell in slide
      if (!slide.cells.length) {
        slide.addCell(cell);
        return;
      }
      var slideWidth = slide.outerWidth - slide.firstMargin + (cell.size.outerWidth - cell.size[nextMargin]);
      if (canCellFit.call(this, i, slideWidth)) {
        slide.addCell(cell);
      } else {
        // doesn't fit, new slide
        slide.updateTarget();
        slide = new Slide(this);
        this.slides.push(slide);
        slide.addCell(cell);
      }
    }, this);
    // last slide
    slide.updateTarget();
    // update .selectedSlide
    this.updateSelectedSlide();
  };
  proto._getCanCellFit = function () {
    var groupCells = this.options.groupCells;
    if (!groupCells) {
      return function () {
        return false;
      };
    } else if (typeof groupCells == 'number') {
      // group by number. 3 -> [0,1,2], [3,4,5], ...
      var number = parseInt(groupCells, 10);
      return function (i) {
        return i % number !== 0;
      };
    }
    // default, group by width of slide
    // parse '75%
    var percentMatch = typeof groupCells == 'string' && groupCells.match(/^(\d+)%$/);
    var percent = percentMatch ? parseInt(percentMatch[1], 10) / 100 : 1;
    return function (i, slideWidth) {
      /* eslint-disable-next-line no-invalid-this */
      return slideWidth <= (this.size.innerWidth + 1) * percent;
    };
  };

  // alias _init for jQuery plugin .flickity()
  proto._init = proto.reposition = function () {
    this.positionCells();
    this.positionSliderAtSelected();
  };
  proto.getSize = function () {
    this.size = getSize(this.element);
    this.setCellAlign();
    this.cursorPosition = this.size.innerWidth * this.cellAlign;
  };
  var cellAlignShorthands = {
    // cell align, then based on origin side
    center: {
      left: 0.5,
      right: 0.5
    },
    left: {
      left: 0,
      right: 1
    },
    right: {
      right: 0,
      left: 1
    }
  };
  proto.setCellAlign = function () {
    var shorthand = cellAlignShorthands[this.options.cellAlign];
    this.cellAlign = shorthand ? shorthand[this.originSide] : this.options.cellAlign;
  };
  proto.setGallerySize = function () {
    if (this.options.setGallerySize) {
      var height = this.options.adaptiveHeight && this.selectedSlide ? this.selectedSlide.height : this.maxCellHeight;
      this.viewport.style.height = height + 'px';
    }
  };
  proto._getWrapShiftCells = function () {
    // only for wrap-around
    if (!this.options.wrapAround) {
      return;
    }
    // unshift previous cells
    this._unshiftCells(this.beforeShiftCells);
    this._unshiftCells(this.afterShiftCells);
    // get before cells
    // initial gap
    var gapX = this.cursorPosition;
    var cellIndex = this.cells.length - 1;
    this.beforeShiftCells = this._getGapCells(gapX, cellIndex, -1);
    // get after cells
    // ending gap between last cell and end of gallery viewport
    gapX = this.size.innerWidth - this.cursorPosition;
    // start cloning at first cell, working forwards
    this.afterShiftCells = this._getGapCells(gapX, 0, 1);
  };
  proto._getGapCells = function (gapX, cellIndex, increment) {
    // keep adding cells until the cover the initial gap
    var cells = [];
    while (gapX > 0) {
      var cell = this.cells[cellIndex];
      if (!cell) {
        break;
      }
      cells.push(cell);
      cellIndex += increment;
      gapX -= cell.size.outerWidth;
    }
    return cells;
  };

  // ----- contain ----- //

  // contain cell targets so no excess sliding
  proto._containSlides = function () {
    if (!this.options.contain || this.options.wrapAround || !this.cells.length) {
      return;
    }
    var isRightToLeft = this.options.rightToLeft;
    var beginMargin = isRightToLeft ? 'marginRight' : 'marginLeft';
    var endMargin = isRightToLeft ? 'marginLeft' : 'marginRight';
    var contentWidth = this.slideableWidth - this.getLastCell().size[endMargin];
    // content is less than gallery size
    var isContentSmaller = contentWidth < this.size.innerWidth;
    // bounds
    var beginBound = this.cursorPosition + this.cells[0].size[beginMargin];
    var endBound = contentWidth - this.size.innerWidth * (1 - this.cellAlign);
    // contain each cell target
    this.slides.forEach(function (slide) {
      if (isContentSmaller) {
        // all cells fit inside gallery
        slide.target = contentWidth * this.cellAlign;
      } else {
        // contain to bounds
        slide.target = Math.max(slide.target, beginBound);
        slide.target = Math.min(slide.target, endBound);
      }
    }, this);
  };

  // -----  ----- //

  /**
   * emits events via eventEmitter and jQuery events
   * @param {String} type - name of event
   * @param {Event} event - original event
   * @param {Array} args - extra arguments
   */
  proto.dispatchEvent = function (type, event, args) {
    var emitArgs = event ? [event].concat(args) : args;
    this.emitEvent(type, emitArgs);
    if (jQuery && this.$element) {
      // default trigger with type if no event
      type += this.options.namespaceJQueryEvents ? '.flickity' : '';
      var $event = type;
      if (event) {
        // create jQuery event
        var jQEvent = new jQuery.Event(event);
        jQEvent.type = type;
        $event = jQEvent;
      }
      this.$element.trigger($event, args);
    }
  };

  // -------------------------- select -------------------------- //

  /**
   * @param {Integer} index - index of the slide
   * @param {Boolean} isWrap - will wrap-around to last/first if at the end
   * @param {Boolean} isInstant - will immediately set position at selected cell
   */
  proto.select = function (index, isWrap, isInstant) {
    if (!this.isActive) {
      return;
    }
    index = parseInt(index, 10);
    this._wrapSelect(index);
    if (this.options.wrapAround || isWrap) {
      index = utils.modulo(index, this.slides.length);
    }
    // bail if invalid index
    if (!this.slides[index]) {
      return;
    }
    var prevIndex = this.selectedIndex;
    this.selectedIndex = index;
    this.updateSelectedSlide();
    if (isInstant) {
      this.positionSliderAtSelected();
    } else {
      this.startAnimation();
    }
    if (this.options.adaptiveHeight) {
      this.setGallerySize();
    }
    // events
    this.dispatchEvent('select', null, [index]);
    // change event if new index
    if (index != prevIndex) {
      this.dispatchEvent('change', null, [index]);
    }
    // old v1 event name, remove in v3
    this.dispatchEvent('cellSelect');
  };

  // wraps position for wrapAround, to move to closest slide. #113
  proto._wrapSelect = function (index) {
    var len = this.slides.length;
    var isWrapping = this.options.wrapAround && len > 1;
    if (!isWrapping) {
      return index;
    }
    var wrapIndex = utils.modulo(index, len);
    // go to shortest
    var delta = Math.abs(wrapIndex - this.selectedIndex);
    var backWrapDelta = Math.abs(wrapIndex + len - this.selectedIndex);
    var forewardWrapDelta = Math.abs(wrapIndex - len - this.selectedIndex);
    if (!this.isDragSelect && backWrapDelta < delta) {
      index += len;
    } else if (!this.isDragSelect && forewardWrapDelta < delta) {
      index -= len;
    }
    // wrap position so slider is within normal area
    if (index < 0) {
      this.x -= this.slideableWidth;
    } else if (index >= len) {
      this.x += this.slideableWidth;
    }
  };
  proto.previous = function (isWrap, isInstant) {
    this.select(this.selectedIndex - 1, isWrap, isInstant);
  };
  proto.next = function (isWrap, isInstant) {
    this.select(this.selectedIndex + 1, isWrap, isInstant);
  };
  proto.updateSelectedSlide = function () {
    var slide = this.slides[this.selectedIndex];
    // selectedIndex could be outside of slides, if triggered before resize()
    if (!slide) {
      return;
    }
    // unselect previous selected slide
    this.unselectSelectedSlide();
    // update new selected slide
    this.selectedSlide = slide;
    slide.select();
    this.selectedCells = slide.cells;
    this.selectedElements = slide.getCellElements();
    // HACK: selectedCell & selectedElement is first cell in slide, backwards compatibility
    // Remove in v3?
    this.selectedCell = slide.cells[0];
    this.selectedElement = this.selectedElements[0];
  };
  proto.unselectSelectedSlide = function () {
    if (this.selectedSlide) {
      this.selectedSlide.unselect();
    }
  };
  proto.selectInitialIndex = function () {
    var initialIndex = this.options.initialIndex;
    // already activated, select previous selectedIndex
    if (this.isInitActivated) {
      this.select(this.selectedIndex, false, true);
      return;
    }
    // select with selector string
    if (initialIndex && typeof initialIndex == 'string') {
      var cell = this.queryCell(initialIndex);
      if (cell) {
        this.selectCell(initialIndex, false, true);
        return;
      }
    }
    var index = 0;
    // select with number
    if (initialIndex && this.slides[initialIndex]) {
      index = initialIndex;
    }
    // select instantly
    this.select(index, false, true);
  };

  /**
   * select slide from number or cell element
   * @param {[Element, Number]} value - zero-based index or element to select
   * @param {Boolean} isWrap - enables wrapping around for extra index
   * @param {Boolean} isInstant - disables slide animation
   */
  proto.selectCell = function (value, isWrap, isInstant) {
    // get cell
    var cell = this.queryCell(value);
    if (!cell) {
      return;
    }
    var index = this.getCellSlideIndex(cell);
    this.select(index, isWrap, isInstant);
  };
  proto.getCellSlideIndex = function (cell) {
    // get index of slides that has cell
    for (var i = 0; i < this.slides.length; i++) {
      var slide = this.slides[i];
      var index = slide.cells.indexOf(cell);
      if (index != -1) {
        return i;
      }
    }
  };

  // -------------------------- get cells -------------------------- //

  /**
   * get Flickity.Cell, given an Element
   * @param {Element} elem - matching cell element
   * @returns {Flickity.Cell} cell - matching cell
   */
  proto.getCell = function (elem) {
    // loop through cells to get the one that matches
    for (var i = 0; i < this.cells.length; i++) {
      var cell = this.cells[i];
      if (cell.element == elem) {
        return cell;
      }
    }
  };

  /**
   * get collection of Flickity.Cells, given Elements
   * @param {[Element, Array, NodeList]} elems - multiple elements
   * @returns {Array} cells - Flickity.Cells
   */
  proto.getCells = function (elems) {
    elems = utils.makeArray(elems);
    var cells = [];
    elems.forEach(function (elem) {
      var cell = this.getCell(elem);
      if (cell) {
        cells.push(cell);
      }
    }, this);
    return cells;
  };

  /**
   * get cell elements
   * @returns {Array} cellElems
   */
  proto.getCellElements = function () {
    return this.cells.map(function (cell) {
      return cell.element;
    });
  };

  /**
   * get parent cell from an element
   * @param {Element} elem - child element
   * @returns {Flickit.Cell} cell - parent cell
   */
  proto.getParentCell = function (elem) {
    // first check if elem is cell
    var cell = this.getCell(elem);
    if (cell) {
      return cell;
    }
    // try to get parent cell elem
    elem = utils.getParent(elem, '.flickity-slider > *');
    return this.getCell(elem);
  };

  /**
   * get cells adjacent to a slide
   * @param {Integer} adjCount - number of adjacent slides
   * @param {Integer} index - index of slide to start
   * @returns {Array} cells - array of Flickity.Cells
   */
  proto.getAdjacentCellElements = function (adjCount, index) {
    if (!adjCount) {
      return this.selectedSlide.getCellElements();
    }
    index = index === undefined ? this.selectedIndex : index;
    var len = this.slides.length;
    if (1 + adjCount * 2 >= len) {
      return this.getCellElements();
    }
    var cellElems = [];
    for (var i = index - adjCount; i <= index + adjCount; i++) {
      var slideIndex = this.options.wrapAround ? utils.modulo(i, len) : i;
      var slide = this.slides[slideIndex];
      if (slide) {
        cellElems = cellElems.concat(slide.getCellElements());
      }
    }
    return cellElems;
  };

  /**
   * select slide from number or cell element
   * @param {[Element, String, Number]} selector - element, selector string, or index
   * @returns {Flickity.Cell} - matching cell
   */
  proto.queryCell = function (selector) {
    if (typeof selector == 'number') {
      // use number as index
      return this.cells[selector];
    }
    if (typeof selector == 'string') {
      // do not select invalid selectors from hash: #123, #/. #791
      if (selector.match(/^[#.]?[\d/]/)) {
        return;
      }
      // use string as selector, get element
      selector = this.element.querySelector(selector);
    }
    // get cell from element
    return this.getCell(selector);
  };

  // -------------------------- events -------------------------- //

  proto.uiChange = function () {
    this.emitEvent('uiChange');
  };

  // keep focus on element when child UI elements are clicked
  proto.childUIPointerDown = function (event) {
    // HACK iOS does not allow touch events to bubble up?!
    if (event.type != 'touchstart') {
      event.preventDefault();
    }
    this.focus();
  };

  // ----- resize ----- //

  proto.onresize = function () {
    this.watchCSS();
    this.resize();
  };
  utils.debounceMethod(Flickity, 'onresize', 150);
  proto.resize = function () {
    // #1177 disable resize behavior when animating or dragging for iOS 15
    if (!this.isActive || this.isAnimating || this.isDragging) {
      return;
    }
    this.getSize();
    // wrap values
    if (this.options.wrapAround) {
      this.x = utils.modulo(this.x, this.slideableWidth);
    }
    this.positionCells();
    this._getWrapShiftCells();
    this.setGallerySize();
    this.emitEvent('resize');
    // update selected index for group slides, instant
    // TODO: position can be lost between groups of various numbers
    var selectedElement = this.selectedElements && this.selectedElements[0];
    this.selectCell(selectedElement, false, true);
  };

  // watches the :after property, activates/deactivates
  proto.watchCSS = function () {
    var watchOption = this.options.watchCSS;
    if (!watchOption) {
      return;
    }
    var afterContent = getComputedStyle(this.element, ':after').content;
    // activate if :after { content: 'flickity' }
    if (afterContent.indexOf('flickity') != -1) {
      this.activate();
    } else {
      this.deactivate();
    }
  };

  // ----- keydown ----- //

  // go previous/next if left/right keys pressed
  proto.onkeydown = function (event) {
    // only work if element is in focus
    var isNotFocused = document.activeElement && document.activeElement != this.element;
    if (!this.options.accessibility || isNotFocused) {
      return;
    }
    var handler = Flickity.keyboardHandlers[event.keyCode];
    if (handler) {
      handler.call(this);
    }
  };
  Flickity.keyboardHandlers = {
    // left arrow
    37: function _() {
      var leftMethod = this.options.rightToLeft ? 'next' : 'previous';
      this.uiChange();
      this[leftMethod]();
    },
    // right arrow
    39: function _() {
      var rightMethod = this.options.rightToLeft ? 'previous' : 'next';
      this.uiChange();
      this[rightMethod]();
    }
  };

  // ----- focus ----- //

  proto.focus = function () {
    // TODO remove scrollTo once focus options gets more support
    // https://developer.mozilla.org/en-US/docs/Web/API/HTMLElement/focus ...
    //    #Browser_compatibility
    var prevScrollY = window.pageYOffset;
    this.element.focus({
      preventScroll: true
    });
    // hack to fix scroll jump after focus, #76
    if (window.pageYOffset != prevScrollY) {
      window.scrollTo(window.pageXOffset, prevScrollY);
    }
  };

  // -------------------------- destroy -------------------------- //

  // deactivate all Flickity functionality, but keep stuff available
  proto.deactivate = function () {
    if (!this.isActive) {
      return;
    }
    this.element.classList.remove('flickity-enabled');
    this.element.classList.remove('flickity-rtl');
    this.unselectSelectedSlide();
    // destroy cells
    this.cells.forEach(function (cell) {
      cell.destroy();
    });
    this.element.removeChild(this.viewport);
    // move child elements back into element
    moveElements(this.slider.children, this.element);
    if (this.options.accessibility) {
      this.element.removeAttribute('tabIndex');
      this.element.removeEventListener('keydown', this);
    }
    // set flags
    this.isActive = false;
    this.emitEvent('deactivate');
  };
  proto.destroy = function () {
    this.deactivate();
    window.removeEventListener('resize', this);
    this.allOff();
    this.emitEvent('destroy');
    if (jQuery && this.$element) {
      jQuery.removeData(this.element, 'flickity');
    }
    delete this.element.flickityGUID;
    delete instances[this.guid];
  };

  // -------------------------- prototype -------------------------- //

  utils.extend(proto, animatePrototype);

  // -------------------------- extras -------------------------- //

  /**
   * get Flickity instance from element
   * @param {[Element, String]} elem - element or selector string
   * @returns {Flickity} - Flickity instance
   */
  Flickity.data = function (elem) {
    elem = utils.getQueryElement(elem);
    var id = elem && elem.flickityGUID;
    return id && instances[id];
  };
  utils.htmlInit(Flickity, 'flickity');
  if (jQuery && jQuery.bridget) {
    jQuery.bridget('flickity', Flickity);
  }

  // set internal jQuery, for Webpack + jQuery v3, #478
  Flickity.setJQuery = function (jq) {
    jQuery = jq;
  };
  Flickity.Cell = Cell;
  Flickity.Slide = Slide;
  return Flickity;
});

/*!
 * Unipointer v2.4.0
 * base class for doing one thing with pointer event
 * MIT license
 */

/*jshint browser: true, undef: true, unused: true, strict: true */

(function (window, factory) {
  // universal module definition
  /* jshint strict: false */ /*global define, module, require */
  if (typeof define == 'function' && define.amd) {
    // AMD
    define('unipointer/unipointer', ['ev-emitter/ev-emitter'], function (EvEmitter) {
      return factory(window, EvEmitter);
    });
  } else if ((typeof module === "undefined" ? "undefined" : _typeof(module)) == 'object' && module.exports) {
    // CommonJS
    module.exports = factory(window, require('ev-emitter'));
  } else {
    // browser global
    window.Unipointer = factory(window, window.EvEmitter);
  }
})(window, function factory(window, EvEmitter) {
  function noop() {}
  function Unipointer() {}

  // inherit EvEmitter
  var proto = Unipointer.prototype = Object.create(EvEmitter.prototype);
  proto.bindStartEvent = function (elem) {
    this._bindStartEvent(elem, true);
  };
  proto.unbindStartEvent = function (elem) {
    this._bindStartEvent(elem, false);
  };

  /**
   * Add or remove start event
   * @param {Boolean} isAdd - remove if falsey
   */
  proto._bindStartEvent = function (elem, isAdd) {
    // munge isAdd, default to true
    isAdd = isAdd === undefined ? true : isAdd;
    var bindMethod = isAdd ? 'addEventListener' : 'removeEventListener';

    // default to mouse events
    var startEvent = 'mousedown';
    if ('ontouchstart' in window) {
      // HACK prefer Touch Events as you can preventDefault on touchstart to
      // disable scroll in iOS & mobile Chrome metafizzy/flickity#1177
      startEvent = 'touchstart';
    } else if (window.PointerEvent) {
      // Pointer Events
      startEvent = 'pointerdown';
    }
    elem[bindMethod](startEvent, this);
  };

  // trigger handler methods for events
  proto.handleEvent = function (event) {
    var method = 'on' + event.type;
    if (this[method]) {
      this[method](event);
    }
  };

  // returns the touch that we're keeping track of
  proto.getTouch = function (touches) {
    for (var i = 0; i < touches.length; i++) {
      var touch = touches[i];
      if (touch.identifier == this.pointerIdentifier) {
        return touch;
      }
    }
  };

  // ----- start event ----- //

  proto.onmousedown = function (event) {
    // dismiss clicks from right or middle buttons
    var button = event.button;
    if (button && button !== 0 && button !== 1) {
      return;
    }
    this._pointerDown(event, event);
  };
  proto.ontouchstart = function (event) {
    this._pointerDown(event, event.changedTouches[0]);
  };
  proto.onpointerdown = function (event) {
    this._pointerDown(event, event);
  };

  /**
   * pointer start
   * @param {Event} event
   * @param {Event or Touch} pointer
   */
  proto._pointerDown = function (event, pointer) {
    // dismiss right click and other pointers
    // button = 0 is okay, 1-4 not
    if (event.button || this.isPointerDown) {
      return;
    }
    this.isPointerDown = true;
    // save pointer identifier to match up touch events
    this.pointerIdentifier = pointer.pointerId !== undefined ?
    // pointerId for pointer events, touch.indentifier for touch events
    pointer.pointerId : pointer.identifier;
    this.pointerDown(event, pointer);
  };
  proto.pointerDown = function (event, pointer) {
    this._bindPostStartEvents(event);
    this.emitEvent('pointerDown', [event, pointer]);
  };

  // hash of events to be bound after start event
  var postStartEvents = {
    mousedown: ['mousemove', 'mouseup'],
    touchstart: ['touchmove', 'touchend', 'touchcancel'],
    pointerdown: ['pointermove', 'pointerup', 'pointercancel']
  };
  proto._bindPostStartEvents = function (event) {
    if (!event) {
      return;
    }
    // get proper events to match start event
    var events = postStartEvents[event.type];
    // bind events to node
    events.forEach(function (eventName) {
      window.addEventListener(eventName, this);
    }, this);
    // save these arguments
    this._boundPointerEvents = events;
  };
  proto._unbindPostStartEvents = function () {
    // check for _boundEvents, in case dragEnd triggered twice (old IE8 bug)
    if (!this._boundPointerEvents) {
      return;
    }
    this._boundPointerEvents.forEach(function (eventName) {
      window.removeEventListener(eventName, this);
    }, this);
    delete this._boundPointerEvents;
  };

  // ----- move event ----- //

  proto.onmousemove = function (event) {
    this._pointerMove(event, event);
  };
  proto.onpointermove = function (event) {
    if (event.pointerId == this.pointerIdentifier) {
      this._pointerMove(event, event);
    }
  };
  proto.ontouchmove = function (event) {
    var touch = this.getTouch(event.changedTouches);
    if (touch) {
      this._pointerMove(event, touch);
    }
  };

  /**
   * pointer move
   * @param {Event} event
   * @param {Event or Touch} pointer
   * @private
   */
  proto._pointerMove = function (event, pointer) {
    this.pointerMove(event, pointer);
  };

  // public
  proto.pointerMove = function (event, pointer) {
    this.emitEvent('pointerMove', [event, pointer]);
  };

  // ----- end event ----- //

  proto.onmouseup = function (event) {
    this._pointerUp(event, event);
  };
  proto.onpointerup = function (event) {
    if (event.pointerId == this.pointerIdentifier) {
      this._pointerUp(event, event);
    }
  };
  proto.ontouchend = function (event) {
    var touch = this.getTouch(event.changedTouches);
    if (touch) {
      this._pointerUp(event, touch);
    }
  };

  /**
   * pointer up
   * @param {Event} event
   * @param {Event or Touch} pointer
   * @private
   */
  proto._pointerUp = function (event, pointer) {
    this._pointerDone();
    this.pointerUp(event, pointer);
  };

  // public
  proto.pointerUp = function (event, pointer) {
    this.emitEvent('pointerUp', [event, pointer]);
  };

  // ----- pointer done ----- //

  // triggered on pointer up & pointer cancel
  proto._pointerDone = function () {
    this._pointerReset();
    this._unbindPostStartEvents();
    this.pointerDone();
  };
  proto._pointerReset = function () {
    // reset properties
    this.isPointerDown = false;
    delete this.pointerIdentifier;
  };
  proto.pointerDone = noop;

  // ----- pointer cancel ----- //

  proto.onpointercancel = function (event) {
    if (event.pointerId == this.pointerIdentifier) {
      this._pointerCancel(event, event);
    }
  };
  proto.ontouchcancel = function (event) {
    var touch = this.getTouch(event.changedTouches);
    if (touch) {
      this._pointerCancel(event, touch);
    }
  };

  /**
   * pointer cancel
   * @param {Event} event
   * @param {Event or Touch} pointer
   * @private
   */
  proto._pointerCancel = function (event, pointer) {
    this._pointerDone();
    this.pointerCancel(event, pointer);
  };

  // public
  proto.pointerCancel = function (event, pointer) {
    this.emitEvent('pointerCancel', [event, pointer]);
  };

  // -----  ----- //

  // utility function for getting x/y coords from event
  Unipointer.getPointerPoint = function (pointer) {
    return {
      x: pointer.pageX,
      y: pointer.pageY
    };
  };

  // -----  ----- //

  return Unipointer;
});

/*!
 * Unidragger v2.4.0
 * Draggable base class
 * MIT license
 */

/*jshint browser: true, unused: true, undef: true, strict: true */

(function (window, factory) {
  // universal module definition
  /*jshint strict: false */ /*globals define, module, require */

  if (typeof define == 'function' && define.amd) {
    // AMD
    define('unidragger/unidragger', ['unipointer/unipointer'], function (Unipointer) {
      return factory(window, Unipointer);
    });
  } else if ((typeof module === "undefined" ? "undefined" : _typeof(module)) == 'object' && module.exports) {
    // CommonJS
    module.exports = factory(window, require('unipointer'));
  } else {
    // browser global
    window.Unidragger = factory(window, window.Unipointer);
  }
})(window, function factory(window, Unipointer) {
  // -------------------------- Unidragger -------------------------- //

  function Unidragger() {}

  // inherit Unipointer & EvEmitter
  var proto = Unidragger.prototype = Object.create(Unipointer.prototype);

  // ----- bind start ----- //

  proto.bindHandles = function () {
    this._bindHandles(true);
  };
  proto.unbindHandles = function () {
    this._bindHandles(false);
  };

  /**
   * Add or remove start event
   * @param {Boolean} isAdd
   */
  proto._bindHandles = function (isAdd) {
    // munge isAdd, default to true
    isAdd = isAdd === undefined ? true : isAdd;
    // bind each handle
    var bindMethod = isAdd ? 'addEventListener' : 'removeEventListener';
    var touchAction = isAdd ? this._touchActionValue : '';
    for (var i = 0; i < this.handles.length; i++) {
      var handle = this.handles[i];
      this._bindStartEvent(handle, isAdd);
      handle[bindMethod]('click', this);
      // touch-action: none to override browser touch gestures. metafizzy/flickity#540
      if (window.PointerEvent) {
        handle.style.touchAction = touchAction;
      }
    }
  };

  // prototype so it can be overwriteable by Flickity
  proto._touchActionValue = 'none';

  // ----- start event ----- //

  /**
   * pointer start
   * @param {Event} event
   * @param {Event or Touch} pointer
   */
  proto.pointerDown = function (event, pointer) {
    var isOkay = this.okayPointerDown(event);
    if (!isOkay) {
      return;
    }
    // track start event position
    // Safari 9 overrides pageX and pageY. These values needs to be copied. flickity#842
    this.pointerDownPointer = {
      pageX: pointer.pageX,
      pageY: pointer.pageY
    };
    event.preventDefault();
    this.pointerDownBlur();
    // bind move and end events
    this._bindPostStartEvents(event);
    this.emitEvent('pointerDown', [event, pointer]);
  };

  // nodes that have text fields
  var cursorNodes = {
    TEXTAREA: true,
    INPUT: true,
    SELECT: true,
    OPTION: true
  };

  // input types that do not have text fields
  var clickTypes = {
    radio: true,
    checkbox: true,
    button: true,
    submit: true,
    image: true,
    file: true
  };

  // dismiss inputs with text fields. flickity#403, flickity#404
  proto.okayPointerDown = function (event) {
    var isCursorNode = cursorNodes[event.target.nodeName];
    var isClickType = clickTypes[event.target.type];
    var isOkay = !isCursorNode || isClickType;
    if (!isOkay) {
      this._pointerReset();
    }
    return isOkay;
  };

  // kludge to blur previously focused input
  proto.pointerDownBlur = function () {
    var focused = document.activeElement;
    // do not blur body for IE10, metafizzy/flickity#117
    var canBlur = focused && focused.blur && focused != document.body;
    if (canBlur) {
      focused.blur();
    }
  };

  // ----- move event ----- //

  /**
   * drag move
   * @param {Event} event
   * @param {Event or Touch} pointer
   */
  proto.pointerMove = function (event, pointer) {
    var moveVector = this._dragPointerMove(event, pointer);
    this.emitEvent('pointerMove', [event, pointer, moveVector]);
    this._dragMove(event, pointer, moveVector);
  };

  // base pointer move logic
  proto._dragPointerMove = function (event, pointer) {
    var moveVector = {
      x: pointer.pageX - this.pointerDownPointer.pageX,
      y: pointer.pageY - this.pointerDownPointer.pageY
    };
    // start drag if pointer has moved far enough to start drag
    if (!this.isDragging && this.hasDragStarted(moveVector)) {
      this._dragStart(event, pointer);
    }
    return moveVector;
  };

  // condition if pointer has moved far enough to start drag
  proto.hasDragStarted = function (moveVector) {
    return Math.abs(moveVector.x) > 3 || Math.abs(moveVector.y) > 3;
  };

  // ----- end event ----- //

  /**
   * pointer up
   * @param {Event} event
   * @param {Event or Touch} pointer
   */
  proto.pointerUp = function (event, pointer) {
    this.emitEvent('pointerUp', [event, pointer]);
    this._dragPointerUp(event, pointer);
  };
  proto._dragPointerUp = function (event, pointer) {
    if (this.isDragging) {
      this._dragEnd(event, pointer);
    } else {
      // pointer didn't move enough for drag to start
      this._staticClick(event, pointer);
    }
  };

  // -------------------------- drag -------------------------- //

  // dragStart
  proto._dragStart = function (event, pointer) {
    this.isDragging = true;
    // prevent clicks
    this.isPreventingClicks = true;
    this.dragStart(event, pointer);
  };
  proto.dragStart = function (event, pointer) {
    this.emitEvent('dragStart', [event, pointer]);
  };

  // dragMove
  proto._dragMove = function (event, pointer, moveVector) {
    // do not drag if not dragging yet
    if (!this.isDragging) {
      return;
    }
    this.dragMove(event, pointer, moveVector);
  };
  proto.dragMove = function (event, pointer, moveVector) {
    event.preventDefault();
    this.emitEvent('dragMove', [event, pointer, moveVector]);
  };

  // dragEnd
  proto._dragEnd = function (event, pointer) {
    // set flags
    this.isDragging = false;
    // re-enable clicking async
    setTimeout(function () {
      delete this.isPreventingClicks;
    }.bind(this));
    this.dragEnd(event, pointer);
  };
  proto.dragEnd = function (event, pointer) {
    this.emitEvent('dragEnd', [event, pointer]);
  };

  // ----- onclick ----- //

  // handle all clicks and prevent clicks when dragging
  proto.onclick = function (event) {
    if (this.isPreventingClicks) {
      event.preventDefault();
    }
  };

  // ----- staticClick ----- //

  // triggered after pointer down & up with no/tiny movement
  proto._staticClick = function (event, pointer) {
    // ignore emulated mouse up clicks
    if (this.isIgnoringMouseUp && event.type == 'mouseup') {
      return;
    }
    this.staticClick(event, pointer);

    // set flag for emulated clicks 300ms after touchend
    if (event.type != 'mouseup') {
      this.isIgnoringMouseUp = true;
      // reset flag after 300ms
      setTimeout(function () {
        delete this.isIgnoringMouseUp;
      }.bind(this), 400);
    }
  };
  proto.staticClick = function (event, pointer) {
    this.emitEvent('staticClick', [event, pointer]);
  };

  // ----- utils ----- //

  Unidragger.getPointerPoint = Unipointer.getPointerPoint;

  // -----  ----- //

  return Unidragger;
});

// drag
(function (window, factory) {
  // universal module definition
  if (typeof define == 'function' && define.amd) {
    // AMD
    define('flickity/js/drag', ['./flickity', 'unidragger/unidragger', 'fizzy-ui-utils/utils'], function (Flickity, Unidragger, utils) {
      return factory(window, Flickity, Unidragger, utils);
    });
  } else if ((typeof module === "undefined" ? "undefined" : _typeof(module)) == 'object' && module.exports) {
    // CommonJS
    module.exports = factory(window, require('./flickity'), require('unidragger'), require('fizzy-ui-utils'));
  } else {
    // browser global
    window.Flickity = factory(window, window.Flickity, window.Unidragger, window.fizzyUIUtils);
  }
})(window, function factory(window, Flickity, Unidragger, utils) {
  // ----- defaults ----- //

  utils.extend(Flickity.defaults, {
    draggable: '>1',
    dragThreshold: 3
  });

  // ----- create ----- //

  Flickity.createMethods.push('_createDrag');

  // -------------------------- drag prototype -------------------------- //

  var proto = Flickity.prototype;
  utils.extend(proto, Unidragger.prototype);
  proto._touchActionValue = 'pan-y';

  // --------------------------  -------------------------- //

  proto._createDrag = function () {
    this.on('activate', this.onActivateDrag);
    this.on('uiChange', this._uiChangeDrag);
    this.on('deactivate', this.onDeactivateDrag);
    this.on('cellChange', this.updateDraggable);
    // TODO updateDraggable on resize? if groupCells & slides change
  };

  proto.onActivateDrag = function () {
    this.handles = [this.viewport];
    this.bindHandles();
    this.updateDraggable();
  };
  proto.onDeactivateDrag = function () {
    this.unbindHandles();
    this.element.classList.remove('is-draggable');
  };
  proto.updateDraggable = function () {
    // disable dragging if less than 2 slides. #278
    if (this.options.draggable == '>1') {
      this.isDraggable = this.slides.length > 1;
    } else {
      this.isDraggable = this.options.draggable;
    }
    if (this.isDraggable) {
      this.element.classList.add('is-draggable');
    } else {
      this.element.classList.remove('is-draggable');
    }
  };

  // backwards compatibility
  proto.bindDrag = function () {
    this.options.draggable = true;
    this.updateDraggable();
  };
  proto.unbindDrag = function () {
    this.options.draggable = false;
    this.updateDraggable();
  };
  proto._uiChangeDrag = function () {
    delete this.isFreeScrolling;
  };

  // -------------------------- pointer events -------------------------- //

  proto.pointerDown = function (event, pointer) {
    if (!this.isDraggable) {
      this._pointerDownDefault(event, pointer);
      return;
    }
    var isOkay = this.okayPointerDown(event);
    if (!isOkay) {
      return;
    }
    this._pointerDownPreventDefault(event);
    this.pointerDownFocus(event);
    // blur
    if (document.activeElement != this.element) {
      // do not blur if already focused
      this.pointerDownBlur();
    }

    // stop if it was moving
    this.dragX = this.x;
    this.viewport.classList.add('is-pointer-down');
    // track scrolling
    this.pointerDownScroll = getScrollPosition();
    window.addEventListener('scroll', this);
    this._pointerDownDefault(event, pointer);
  };

  // default pointerDown logic, used for staticClick
  proto._pointerDownDefault = function (event, pointer) {
    // track start event position
    // Safari 9 overrides pageX and pageY. These values needs to be copied. #779
    this.pointerDownPointer = {
      pageX: pointer.pageX,
      pageY: pointer.pageY
    };
    // bind move and end events
    this._bindPostStartEvents(event);
    this.dispatchEvent('pointerDown', event, [pointer]);
  };
  var focusNodes = {
    INPUT: true,
    TEXTAREA: true,
    SELECT: true
  };
  proto.pointerDownFocus = function (event) {
    var isFocusNode = focusNodes[event.target.nodeName];
    if (!isFocusNode) {
      this.focus();
    }
  };
  proto._pointerDownPreventDefault = function (event) {
    var isTouchStart = event.type == 'touchstart';
    var isTouchPointer = event.pointerType == 'touch';
    var isFocusNode = focusNodes[event.target.nodeName];
    if (!isTouchStart && !isTouchPointer && !isFocusNode) {
      event.preventDefault();
    }
  };

  // ----- move ----- //

  proto.hasDragStarted = function (moveVector) {
    return Math.abs(moveVector.x) > this.options.dragThreshold;
  };

  // ----- up ----- //

  proto.pointerUp = function (event, pointer) {
    delete this.isTouchScrolling;
    this.viewport.classList.remove('is-pointer-down');
    this.dispatchEvent('pointerUp', event, [pointer]);
    this._dragPointerUp(event, pointer);
  };
  proto.pointerDone = function () {
    window.removeEventListener('scroll', this);
    delete this.pointerDownScroll;
  };

  // -------------------------- dragging -------------------------- //

  proto.dragStart = function (event, pointer) {
    if (!this.isDraggable) {
      return;
    }
    this.dragStartPosition = this.x;
    this.startAnimation();
    window.removeEventListener('scroll', this);
    this.dispatchEvent('dragStart', event, [pointer]);
  };
  proto.pointerMove = function (event, pointer) {
    var moveVector = this._dragPointerMove(event, pointer);
    this.dispatchEvent('pointerMove', event, [pointer, moveVector]);
    this._dragMove(event, pointer, moveVector);
  };
  proto.dragMove = function (event, pointer, moveVector) {
    if (!this.isDraggable) {
      return;
    }
    event.preventDefault();
    this.previousDragX = this.dragX;
    // reverse if right-to-left
    var direction = this.options.rightToLeft ? -1 : 1;
    if (this.options.wrapAround) {
      // wrap around move. #589
      moveVector.x %= this.slideableWidth;
    }
    var dragX = this.dragStartPosition + moveVector.x * direction;
    if (!this.options.wrapAround && this.slides.length) {
      // slow drag
      var originBound = Math.max(-this.slides[0].target, this.dragStartPosition);
      dragX = dragX > originBound ? (dragX + originBound) * 0.5 : dragX;
      var endBound = Math.min(-this.getLastSlide().target, this.dragStartPosition);
      dragX = dragX < endBound ? (dragX + endBound) * 0.5 : dragX;
    }
    this.dragX = dragX;
    this.dragMoveTime = new Date();
    this.dispatchEvent('dragMove', event, [pointer, moveVector]);
  };
  proto.dragEnd = function (event, pointer) {
    if (!this.isDraggable) {
      return;
    }
    if (this.options.freeScroll) {
      this.isFreeScrolling = true;
    }
    // set selectedIndex based on where flick will end up
    var index = this.dragEndRestingSelect();
    if (this.options.freeScroll && !this.options.wrapAround) {
      // if free-scroll & not wrap around
      // do not free-scroll if going outside of bounding slides
      // so bounding slides can attract slider, and keep it in bounds
      var restingX = this.getRestingPosition();
      this.isFreeScrolling = -restingX > this.slides[0].target && -restingX < this.getLastSlide().target;
    } else if (!this.options.freeScroll && index == this.selectedIndex) {
      // boost selection if selected index has not changed
      index += this.dragEndBoostSelect();
    }
    delete this.previousDragX;
    // apply selection
    // TODO refactor this, selecting here feels weird
    // HACK, set flag so dragging stays in correct direction
    this.isDragSelect = this.options.wrapAround;
    this.select(index);
    delete this.isDragSelect;
    this.dispatchEvent('dragEnd', event, [pointer]);
  };
  proto.dragEndRestingSelect = function () {
    var restingX = this.getRestingPosition();
    // how far away from selected slide
    var distance = Math.abs(this.getSlideDistance(-restingX, this.selectedIndex));
    // get closet resting going up and going down
    var positiveResting = this._getClosestResting(restingX, distance, 1);
    var negativeResting = this._getClosestResting(restingX, distance, -1);
    // use closer resting for wrap-around
    var index = positiveResting.distance < negativeResting.distance ? positiveResting.index : negativeResting.index;
    return index;
  };

  /**
   * given resting X and distance to selected cell
   * get the distance and index of the closest cell
   * @param {Number} restingX - estimated post-flick resting position
   * @param {Number} distance - distance to selected cell
   * @param {Integer} increment - +1 or -1, going up or down
   * @returns {Object} - { distance: {Number}, index: {Integer} }
   */
  proto._getClosestResting = function (restingX, distance, increment) {
    var index = this.selectedIndex;
    var minDistance = Infinity;
    var condition = this.options.contain && !this.options.wrapAround ?
    // if contain, keep going if distance is equal to minDistance
    function (dist, minDist) {
      return dist <= minDist;
    } : function (dist, minDist) {
      return dist < minDist;
    };
    while (condition(distance, minDistance)) {
      // measure distance to next cell
      index += increment;
      minDistance = distance;
      distance = this.getSlideDistance(-restingX, index);
      if (distance === null) {
        break;
      }
      distance = Math.abs(distance);
    }
    return {
      distance: minDistance,
      // selected was previous index
      index: index - increment
    };
  };

  /**
   * measure distance between x and a slide target
   * @param {Number} x - horizontal position
   * @param {Integer} index - slide index
   * @returns {Number} - slide distance
   */
  proto.getSlideDistance = function (x, index) {
    var len = this.slides.length;
    // wrap around if at least 2 slides
    var isWrapAround = this.options.wrapAround && len > 1;
    var slideIndex = isWrapAround ? utils.modulo(index, len) : index;
    var slide = this.slides[slideIndex];
    if (!slide) {
      return null;
    }
    // add distance for wrap-around slides
    var wrap = isWrapAround ? this.slideableWidth * Math.floor(index / len) : 0;
    return x - (slide.target + wrap);
  };
  proto.dragEndBoostSelect = function () {
    // do not boost if no previousDragX or dragMoveTime
    if (this.previousDragX === undefined || !this.dragMoveTime ||
    // or if drag was held for 100 ms
    new Date() - this.dragMoveTime > 100) {
      return 0;
    }
    var distance = this.getSlideDistance(-this.dragX, this.selectedIndex);
    var delta = this.previousDragX - this.dragX;
    if (distance > 0 && delta > 0) {
      // boost to next if moving towards the right, and positive velocity
      return 1;
    } else if (distance < 0 && delta < 0) {
      // boost to previous if moving towards the left, and negative velocity
      return -1;
    }
    return 0;
  };

  // ----- staticClick ----- //

  proto.staticClick = function (event, pointer) {
    // get clickedCell, if cell was clicked
    var clickedCell = this.getParentCell(event.target);
    var cellElem = clickedCell && clickedCell.element;
    var cellIndex = clickedCell && this.cells.indexOf(clickedCell);
    this.dispatchEvent('staticClick', event, [pointer, cellElem, cellIndex]);
  };

  // ----- scroll ----- //

  proto.onscroll = function () {
    var scroll = getScrollPosition();
    var scrollMoveX = this.pointerDownScroll.x - scroll.x;
    var scrollMoveY = this.pointerDownScroll.y - scroll.y;
    // cancel click/tap if scroll is too much
    if (Math.abs(scrollMoveX) > 3 || Math.abs(scrollMoveY) > 3) {
      this._pointerDone();
    }
  };

  // ----- utils ----- //

  function getScrollPosition() {
    return {
      x: window.pageXOffset,
      y: window.pageYOffset
    };
  }

  // -----  ----- //

  return Flickity;
});

// prev/next buttons
(function (window, factory) {
  // universal module definition
  if (typeof define == 'function' && define.amd) {
    // AMD
    define('flickity/js/prev-next-button', ['./flickity', 'unipointer/unipointer', 'fizzy-ui-utils/utils'], function (Flickity, Unipointer, utils) {
      return factory(window, Flickity, Unipointer, utils);
    });
  } else if ((typeof module === "undefined" ? "undefined" : _typeof(module)) == 'object' && module.exports) {
    // CommonJS
    module.exports = factory(window, require('./flickity'), require('unipointer'), require('fizzy-ui-utils'));
  } else {
    // browser global
    factory(window, window.Flickity, window.Unipointer, window.fizzyUIUtils);
  }
})(window, function factory(window, Flickity, Unipointer, utils) {
  'use strict';

  var svgURI = 'http://www.w3.org/2000/svg';

  // -------------------------- PrevNextButton -------------------------- //

  function PrevNextButton(direction, parent) {
    this.direction = direction;
    this.parent = parent;
    this._create();
  }
  PrevNextButton.prototype = Object.create(Unipointer.prototype);
  PrevNextButton.prototype._create = function () {
    // properties
    this.isEnabled = true;
    this.isPrevious = this.direction == -1;
    var leftDirection = this.parent.options.rightToLeft ? 1 : -1;
    this.isLeft = this.direction == leftDirection;
    var element = this.element = document.createElement('button');
    element.className = 'flickity-button flickity-prev-next-button';
    element.className += this.isPrevious ? ' previous' : ' next';
    // prevent button from submitting form http://stackoverflow.com/a/10836076/182183
    element.setAttribute('type', 'button');
    // init as disabled
    this.disable();
    element.setAttribute('aria-label', this.isPrevious ? 'Previous' : 'Next');

    // create arrow
    var svg = this.createSVG();
    element.appendChild(svg);
    // events
    this.parent.on('select', this.update.bind(this));
    this.on('pointerDown', this.parent.childUIPointerDown.bind(this.parent));
  };
  PrevNextButton.prototype.activate = function () {
    this.bindStartEvent(this.element);
    this.element.addEventListener('click', this);
    // add to DOM
    this.parent.element.appendChild(this.element);
  };
  PrevNextButton.prototype.deactivate = function () {
    // remove from DOM
    this.parent.element.removeChild(this.element);
    // click events
    this.unbindStartEvent(this.element);
    this.element.removeEventListener('click', this);
  };
  PrevNextButton.prototype.createSVG = function () {
    var svg = document.createElementNS(svgURI, 'svg');
    svg.setAttribute('class', 'flickity-button-icon');
    svg.setAttribute('viewBox', '0 0 100 100');
    var path = document.createElementNS(svgURI, 'path');
    var pathMovements = getArrowMovements(this.parent.options.arrowShape);
    path.setAttribute('d', pathMovements);
    path.setAttribute('class', 'arrow');
    // rotate arrow
    if (!this.isLeft) {
      path.setAttribute('transform', 'translate(100, 100) rotate(180) ');
    }
    svg.appendChild(path);
    return svg;
  };

  // get SVG path movmement
  function getArrowMovements(shape) {
    // use shape as movement if string
    if (typeof shape == 'string') {
      return shape;
    }
    // create movement string
    return 'M ' + shape.x0 + ',50' + ' L ' + shape.x1 + ',' + (shape.y1 + 50) + ' L ' + shape.x2 + ',' + (shape.y2 + 50) + ' L ' + shape.x3 + ',50 ' + ' L ' + shape.x2 + ',' + (50 - shape.y2) + ' L ' + shape.x1 + ',' + (50 - shape.y1) + ' Z';
  }
  PrevNextButton.prototype.handleEvent = utils.handleEvent;
  PrevNextButton.prototype.onclick = function () {
    if (!this.isEnabled) {
      return;
    }
    this.parent.uiChange();
    var method = this.isPrevious ? 'previous' : 'next';
    this.parent[method]();
  };

  // -----  ----- //

  PrevNextButton.prototype.enable = function () {
    if (this.isEnabled) {
      return;
    }
    this.element.disabled = false;
    this.isEnabled = true;
  };
  PrevNextButton.prototype.disable = function () {
    if (!this.isEnabled) {
      return;
    }
    this.element.disabled = true;
    this.isEnabled = false;
  };
  PrevNextButton.prototype.update = function () {
    // index of first or last slide, if previous or next
    var slides = this.parent.slides;
    // enable is wrapAround and at least 2 slides
    if (this.parent.options.wrapAround && slides.length > 1) {
      this.enable();
      return;
    }
    var lastIndex = slides.length ? slides.length - 1 : 0;
    var boundIndex = this.isPrevious ? 0 : lastIndex;
    var method = this.parent.selectedIndex == boundIndex ? 'disable' : 'enable';
    this[method]();
  };
  PrevNextButton.prototype.destroy = function () {
    this.deactivate();
    this.allOff();
  };

  // -------------------------- Flickity prototype -------------------------- //

  utils.extend(Flickity.defaults, {
    prevNextButtons: true,
    arrowShape: {
      x0: 10,
      x1: 60,
      y1: 50,
      x2: 70,
      y2: 40,
      x3: 30
    }
  });
  Flickity.createMethods.push('_createPrevNextButtons');
  var proto = Flickity.prototype;
  proto._createPrevNextButtons = function () {
    if (!this.options.prevNextButtons) {
      return;
    }
    this.prevButton = new PrevNextButton(-1, this);
    this.nextButton = new PrevNextButton(1, this);
    this.on('activate', this.activatePrevNextButtons);
  };
  proto.activatePrevNextButtons = function () {
    this.prevButton.activate();
    this.nextButton.activate();
    this.on('deactivate', this.deactivatePrevNextButtons);
  };
  proto.deactivatePrevNextButtons = function () {
    this.prevButton.deactivate();
    this.nextButton.deactivate();
    this.off('deactivate', this.deactivatePrevNextButtons);
  };

  // --------------------------  -------------------------- //

  Flickity.PrevNextButton = PrevNextButton;
  return Flickity;
});

// page dots
(function (window, factory) {
  // universal module definition
  if (typeof define == 'function' && define.amd) {
    // AMD
    define('flickity/js/page-dots', ['./flickity', 'unipointer/unipointer', 'fizzy-ui-utils/utils'], function (Flickity, Unipointer, utils) {
      return factory(window, Flickity, Unipointer, utils);
    });
  } else if ((typeof module === "undefined" ? "undefined" : _typeof(module)) == 'object' && module.exports) {
    // CommonJS
    module.exports = factory(window, require('./flickity'), require('unipointer'), require('fizzy-ui-utils'));
  } else {
    // browser global
    factory(window, window.Flickity, window.Unipointer, window.fizzyUIUtils);
  }
})(window, function factory(window, Flickity, Unipointer, utils) {
  // -------------------------- PageDots -------------------------- //

  function PageDots(parent) {
    this.parent = parent;
    this._create();
  }
  PageDots.prototype = Object.create(Unipointer.prototype);
  PageDots.prototype._create = function () {
    // create holder element
    this.holder = document.createElement('ol');
    this.holder.className = 'flickity-page-dots';
    // create dots, array of elements
    this.dots = [];
    // events
    this.handleClick = this.onClick.bind(this);
    this.on('pointerDown', this.parent.childUIPointerDown.bind(this.parent));
  };
  PageDots.prototype.activate = function () {
    this.setDots();
    this.holder.addEventListener('click', this.handleClick);
    this.bindStartEvent(this.holder);
    // add to DOM
    this.parent.element.appendChild(this.holder);
  };
  PageDots.prototype.deactivate = function () {
    this.holder.removeEventListener('click', this.handleClick);
    this.unbindStartEvent(this.holder);
    // remove from DOM
    this.parent.element.removeChild(this.holder);
  };
  PageDots.prototype.setDots = function () {
    // get difference between number of slides and number of dots
    var delta = this.parent.slides.length - this.dots.length;
    if (delta > 0) {
      this.addDots(delta);
    } else if (delta < 0) {
      this.removeDots(-delta);
    }
  };
  PageDots.prototype.addDots = function (count) {
    var fragment = document.createDocumentFragment();
    var newDots = [];
    var length = this.dots.length;
    var max = length + count;
    for (var i = length; i < max; i++) {
      var dot = document.createElement('li');
      dot.className = 'dot';
      dot.setAttribute('aria-label', 'Page dot ' + (i + 1));
      fragment.appendChild(dot);
      newDots.push(dot);
    }
    this.holder.appendChild(fragment);
    this.dots = this.dots.concat(newDots);
  };
  PageDots.prototype.removeDots = function (count) {
    // remove from this.dots collection
    var removeDots = this.dots.splice(this.dots.length - count, count);
    // remove from DOM
    removeDots.forEach(function (dot) {
      this.holder.removeChild(dot);
    }, this);
  };
  PageDots.prototype.updateSelected = function () {
    // remove selected class on previous
    if (this.selectedDot) {
      this.selectedDot.className = 'dot';
      this.selectedDot.removeAttribute('aria-current');
    }
    // don't proceed if no dots
    if (!this.dots.length) {
      return;
    }
    this.selectedDot = this.dots[this.parent.selectedIndex];
    this.selectedDot.className = 'dot is-selected';
    this.selectedDot.setAttribute('aria-current', 'step');
  };
  PageDots.prototype.onTap =
  // old method name, backwards-compatible
  PageDots.prototype.onClick = function (event) {
    var target = event.target;
    // only care about dot clicks
    if (target.nodeName != 'LI') {
      return;
    }
    this.parent.uiChange();
    var index = this.dots.indexOf(target);
    this.parent.select(index);
  };
  PageDots.prototype.destroy = function () {
    this.deactivate();
    this.allOff();
  };
  Flickity.PageDots = PageDots;

  // -------------------------- Flickity -------------------------- //

  utils.extend(Flickity.defaults, {
    pageDots: true
  });
  Flickity.createMethods.push('_createPageDots');
  var proto = Flickity.prototype;
  proto._createPageDots = function () {
    if (!this.options.pageDots) {
      return;
    }
    this.pageDots = new PageDots(this);
    // events
    this.on('activate', this.activatePageDots);
    this.on('select', this.updateSelectedPageDots);
    this.on('cellChange', this.updatePageDots);
    this.on('resize', this.updatePageDots);
    this.on('deactivate', this.deactivatePageDots);
  };
  proto.activatePageDots = function () {
    this.pageDots.activate();
  };
  proto.updateSelectedPageDots = function () {
    this.pageDots.updateSelected();
  };
  proto.updatePageDots = function () {
    this.pageDots.setDots();
  };
  proto.deactivatePageDots = function () {
    this.pageDots.deactivate();
  };

  // -----  ----- //

  Flickity.PageDots = PageDots;
  return Flickity;
});

// player & autoPlay
(function (window, factory) {
  // universal module definition
  if (typeof define == 'function' && define.amd) {
    // AMD
    define('flickity/js/player', ['ev-emitter/ev-emitter', 'fizzy-ui-utils/utils', './flickity'], function (EvEmitter, utils, Flickity) {
      return factory(EvEmitter, utils, Flickity);
    });
  } else if ((typeof module === "undefined" ? "undefined" : _typeof(module)) == 'object' && module.exports) {
    // CommonJS
    module.exports = factory(require('ev-emitter'), require('fizzy-ui-utils'), require('./flickity'));
  } else {
    // browser global
    factory(window.EvEmitter, window.fizzyUIUtils, window.Flickity);
  }
})(window, function factory(EvEmitter, utils, Flickity) {
  // -------------------------- Player -------------------------- //

  function Player(parent) {
    this.parent = parent;
    this.state = 'stopped';
    // visibility change event handler
    this.onVisibilityChange = this.visibilityChange.bind(this);
    this.onVisibilityPlay = this.visibilityPlay.bind(this);
  }
  Player.prototype = Object.create(EvEmitter.prototype);

  // start play
  Player.prototype.play = function () {
    if (this.state == 'playing') {
      return;
    }
    // do not play if page is hidden, start playing when page is visible
    var isPageHidden = document.hidden;
    if (isPageHidden) {
      document.addEventListener('visibilitychange', this.onVisibilityPlay);
      return;
    }
    this.state = 'playing';
    // listen to visibility change
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    // start ticking
    this.tick();
  };
  Player.prototype.tick = function () {
    // do not tick if not playing
    if (this.state != 'playing') {
      return;
    }
    var time = this.parent.options.autoPlay;
    // default to 3 seconds
    time = typeof time == 'number' ? time : 3000;
    var _this = this;
    // HACK: reset ticks if stopped and started within interval
    this.clear();
    this.timeout = setTimeout(function () {
      _this.parent.next(true);
      _this.tick();
    }, time);
  };
  Player.prototype.stop = function () {
    this.state = 'stopped';
    this.clear();
    // remove visibility change event
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
  };
  Player.prototype.clear = function () {
    clearTimeout(this.timeout);
  };
  Player.prototype.pause = function () {
    if (this.state == 'playing') {
      this.state = 'paused';
      this.clear();
    }
  };
  Player.prototype.unpause = function () {
    // re-start play if paused
    if (this.state == 'paused') {
      this.play();
    }
  };

  // pause if page visibility is hidden, unpause if visible
  Player.prototype.visibilityChange = function () {
    var isPageHidden = document.hidden;
    this[isPageHidden ? 'pause' : 'unpause']();
  };
  Player.prototype.visibilityPlay = function () {
    this.play();
    document.removeEventListener('visibilitychange', this.onVisibilityPlay);
  };

  // -------------------------- Flickity -------------------------- //

  utils.extend(Flickity.defaults, {
    pauseAutoPlayOnHover: true
  });
  Flickity.createMethods.push('_createPlayer');
  var proto = Flickity.prototype;
  proto._createPlayer = function () {
    this.player = new Player(this);
    this.on('activate', this.activatePlayer);
    this.on('uiChange', this.stopPlayer);
    this.on('pointerDown', this.stopPlayer);
    this.on('deactivate', this.deactivatePlayer);
  };
  proto.activatePlayer = function () {
    if (!this.options.autoPlay) {
      return;
    }
    this.player.play();
    this.element.addEventListener('mouseenter', this);
  };

  // Player API, don't hate the ... thanks I know where the door is

  proto.playPlayer = function () {
    this.player.play();
  };
  proto.stopPlayer = function () {
    this.player.stop();
  };
  proto.pausePlayer = function () {
    this.player.pause();
  };
  proto.unpausePlayer = function () {
    this.player.unpause();
  };
  proto.deactivatePlayer = function () {
    this.player.stop();
    this.element.removeEventListener('mouseenter', this);
  };

  // ----- mouseenter/leave ----- //

  // pause auto-play on hover
  proto.onmouseenter = function () {
    if (!this.options.pauseAutoPlayOnHover) {
      return;
    }
    this.player.pause();
    this.element.addEventListener('mouseleave', this);
  };

  // resume auto-play on hover off
  proto.onmouseleave = function () {
    this.player.unpause();
    this.element.removeEventListener('mouseleave', this);
  };

  // -----  ----- //

  Flickity.Player = Player;
  return Flickity;
});

// add, remove cell
(function (window, factory) {
  // universal module definition
  if (typeof define == 'function' && define.amd) {
    // AMD
    define('flickity/js/add-remove-cell', ['./flickity', 'fizzy-ui-utils/utils'], function (Flickity, utils) {
      return factory(window, Flickity, utils);
    });
  } else if ((typeof module === "undefined" ? "undefined" : _typeof(module)) == 'object' && module.exports) {
    // CommonJS
    module.exports = factory(window, require('./flickity'), require('fizzy-ui-utils'));
  } else {
    // browser global
    factory(window, window.Flickity, window.fizzyUIUtils);
  }
})(window, function factory(window, Flickity, utils) {
  // append cells to a document fragment
  function getCellsFragment(cells) {
    var fragment = document.createDocumentFragment();
    cells.forEach(function (cell) {
      fragment.appendChild(cell.element);
    });
    return fragment;
  }

  // -------------------------- add/remove cell prototype -------------------------- //

  var proto = Flickity.prototype;

  /**
   * Insert, prepend, or append cells
   * @param {[Element, Array, NodeList]} elems - Elements to insert
   * @param {Integer} index - Zero-based number to insert
   */
  proto.insert = function (elems, index) {
    var cells = this._makeCells(elems);
    if (!cells || !cells.length) {
      return;
    }
    var len = this.cells.length;
    // default to append
    index = index === undefined ? len : index;
    // add cells with document fragment
    var fragment = getCellsFragment(cells);
    // append to slider
    var isAppend = index == len;
    if (isAppend) {
      this.slider.appendChild(fragment);
    } else {
      var insertCellElement = this.cells[index].element;
      this.slider.insertBefore(fragment, insertCellElement);
    }
    // add to this.cells
    if (index === 0) {
      // prepend, add to start
      this.cells = cells.concat(this.cells);
    } else if (isAppend) {
      // append, add to end
      this.cells = this.cells.concat(cells);
    } else {
      // insert in this.cells
      var endCells = this.cells.splice(index, len - index);
      this.cells = this.cells.concat(cells).concat(endCells);
    }
    this._sizeCells(cells);
    this.cellChange(index, true);
  };
  proto.append = function (elems) {
    this.insert(elems, this.cells.length);
  };
  proto.prepend = function (elems) {
    this.insert(elems, 0);
  };

  /**
   * Remove cells
   * @param {[Element, Array, NodeList]} elems - ELements to remove
   */
  proto.remove = function (elems) {
    var cells = this.getCells(elems);
    if (!cells || !cells.length) {
      return;
    }
    var minCellIndex = this.cells.length - 1;
    // remove cells from collection & DOM
    cells.forEach(function (cell) {
      cell.remove();
      var index = this.cells.indexOf(cell);
      minCellIndex = Math.min(index, minCellIndex);
      utils.removeFrom(this.cells, cell);
    }, this);
    this.cellChange(minCellIndex, true);
  };

  /**
   * logic to be run after a cell's size changes
   * @param {Element} elem - cell's element
   */
  proto.cellSizeChange = function (elem) {
    var cell = this.getCell(elem);
    if (!cell) {
      return;
    }
    cell.getSize();
    var index = this.cells.indexOf(cell);
    this.cellChange(index);
  };

  /**
   * logic any time a cell is changed: added, removed, or size changed
   * @param {Integer} changedCellIndex - index of the changed cell, optional
   * @param {Boolean} isPositioningSlider - Positions slider after selection
   */
  proto.cellChange = function (changedCellIndex, isPositioningSlider) {
    var prevSelectedElem = this.selectedElement;
    this._positionCells(changedCellIndex);
    this._getWrapShiftCells();
    this.setGallerySize();
    // update selectedIndex
    // try to maintain position & select previous selected element
    var cell = this.getCell(prevSelectedElem);
    if (cell) {
      this.selectedIndex = this.getCellSlideIndex(cell);
    }
    this.selectedIndex = Math.min(this.slides.length - 1, this.selectedIndex);
    this.emitEvent('cellChange', [changedCellIndex]);
    // position slider
    this.select(this.selectedIndex);
    // do not position slider after lazy load
    if (isPositioningSlider) {
      this.positionSliderAtSelected();
    }
  };

  // -----  ----- //

  return Flickity;
});

// lazyload
(function (window, factory) {
  // universal module definition
  if (typeof define == 'function' && define.amd) {
    // AMD
    define('flickity/js/lazyload', ['./flickity', 'fizzy-ui-utils/utils'], function (Flickity, utils) {
      return factory(window, Flickity, utils);
    });
  } else if ((typeof module === "undefined" ? "undefined" : _typeof(module)) == 'object' && module.exports) {
    // CommonJS
    module.exports = factory(window, require('./flickity'), require('fizzy-ui-utils'));
  } else {
    // browser global
    factory(window, window.Flickity, window.fizzyUIUtils);
  }
})(window, function factory(window, Flickity, utils) {
  'use strict';

  Flickity.createMethods.push('_createLazyload');
  var proto = Flickity.prototype;
  proto._createLazyload = function () {
    this.on('select', this.lazyLoad);
  };
  proto.lazyLoad = function () {
    var lazyLoad = this.options.lazyLoad;
    if (!lazyLoad) {
      return;
    }
    // get adjacent cells, use lazyLoad option for adjacent count
    var adjCount = typeof lazyLoad == 'number' ? lazyLoad : 0;
    var cellElems = this.getAdjacentCellElements(adjCount);
    // get lazy images in those cells
    var lazyImages = [];
    cellElems.forEach(function (cellElem) {
      var lazyCellImages = getCellLazyImages(cellElem);
      lazyImages = lazyImages.concat(lazyCellImages);
    });
    // load lazy images
    lazyImages.forEach(function (img) {
      new LazyLoader(img, this);
    }, this);
  };
  function getCellLazyImages(cellElem) {
    // check if cell element is lazy image
    if (cellElem.nodeName == 'IMG') {
      var lazyloadAttr = cellElem.getAttribute('data-flickity-lazyload');
      var srcAttr = cellElem.getAttribute('data-flickity-lazyload-src');
      var srcsetAttr = cellElem.getAttribute('data-flickity-lazyload-srcset');
      if (lazyloadAttr || srcAttr || srcsetAttr) {
        return [cellElem];
      }
    }
    // select lazy images in cell
    var lazySelector = 'img[data-flickity-lazyload], ' + 'img[data-flickity-lazyload-src], img[data-flickity-lazyload-srcset]';
    var imgs = cellElem.querySelectorAll(lazySelector);
    return utils.makeArray(imgs);
  }

  // -------------------------- LazyLoader -------------------------- //

  /**
   * class to handle loading images
   * @param {Image} img - Image element
   * @param {Flickity} flickity - Flickity instance
   */
  function LazyLoader(img, flickity) {
    this.img = img;
    this.flickity = flickity;
    this.load();
  }
  LazyLoader.prototype.handleEvent = utils.handleEvent;
  LazyLoader.prototype.load = function () {
    this.img.addEventListener('load', this);
    this.img.addEventListener('error', this);
    // get src & srcset
    var src = this.img.getAttribute('data-flickity-lazyload') || this.img.getAttribute('data-flickity-lazyload-src');
    var srcset = this.img.getAttribute('data-flickity-lazyload-srcset');
    // set src & serset
    this.img.src = src;
    if (srcset) {
      this.img.setAttribute('srcset', srcset);
    }
    // remove attr
    this.img.removeAttribute('data-flickity-lazyload');
    this.img.removeAttribute('data-flickity-lazyload-src');
    this.img.removeAttribute('data-flickity-lazyload-srcset');
  };
  LazyLoader.prototype.onload = function (event) {
    this.complete(event, 'flickity-lazyloaded');
  };
  LazyLoader.prototype.onerror = function (event) {
    this.complete(event, 'flickity-lazyerror');
  };
  LazyLoader.prototype.complete = function (event, className) {
    // unbind events
    this.img.removeEventListener('load', this);
    this.img.removeEventListener('error', this);
    var cell = this.flickity.getParentCell(this.img);
    var cellElem = cell && cell.element;
    this.flickity.cellSizeChange(cellElem);
    this.img.classList.add(className);
    this.flickity.dispatchEvent('lazyLoad', event, cellElem);
  };

  // -----  ----- //

  Flickity.LazyLoader = LazyLoader;
  return Flickity;
});

/*!
 * Flickity v2.3.0
 * Touch, responsive, flickable carousels
 *
 * Licensed GPLv3 for open source use
 * or Flickity Commercial License for commercial use
 *
 * https://flickity.metafizzy.co
 * Copyright 2015-2021 Metafizzy
 */

(function (window, factory) {
  // universal module definition
  if (typeof define == 'function' && define.amd) {
    // AMD
    define('flickity/js/index', ['./flickity', './drag', './prev-next-button', './page-dots', './player', './add-remove-cell', './lazyload'], factory);
  } else if ((typeof module === "undefined" ? "undefined" : _typeof(module)) == 'object' && module.exports) {
    // CommonJS
    module.exports = factory(require('./flickity'), require('./drag'), require('./prev-next-button'), require('./page-dots'), require('./player'), require('./add-remove-cell'), require('./lazyload'));
  }
})(window, function factory(Flickity) {
  return Flickity;
});

/*!
 * Flickity asNavFor v2.0.2
 * enable asNavFor for Flickity
 */

/*jshint browser: true, undef: true, unused: true, strict: true*/

(function (window, factory) {
  // universal module definition
  /*jshint strict: false */ /*globals define, module, require */
  if (typeof define == 'function' && define.amd) {
    // AMD
    define('flickity-as-nav-for/as-nav-for', ['flickity/js/index', 'fizzy-ui-utils/utils'], factory);
  } else if ((typeof module === "undefined" ? "undefined" : _typeof(module)) == 'object' && module.exports) {
    // CommonJS
    module.exports = factory(require('flickity'), require('fizzy-ui-utils'));
  } else {
    // browser global
    window.Flickity = factory(window.Flickity, window.fizzyUIUtils);
  }
})(window, function factory(Flickity, utils) {
  // -------------------------- asNavFor prototype -------------------------- //

  // Flickity.defaults.asNavFor = null;

  Flickity.createMethods.push('_createAsNavFor');
  var proto = Flickity.prototype;
  proto._createAsNavFor = function () {
    this.on('activate', this.activateAsNavFor);
    this.on('deactivate', this.deactivateAsNavFor);
    this.on('destroy', this.destroyAsNavFor);
    var asNavForOption = this.options.asNavFor;
    if (!asNavForOption) {
      return;
    }
    // HACK do async, give time for other flickity to be initalized
    var _this = this;
    setTimeout(function initNavCompanion() {
      _this.setNavCompanion(asNavForOption);
    });
  };
  proto.setNavCompanion = function (elem) {
    elem = utils.getQueryElement(elem);
    var companion = Flickity.data(elem);
    // stop if no companion or companion is self
    if (!companion || companion == this) {
      return;
    }
    this.navCompanion = companion;
    // companion select
    var _this = this;
    this.onNavCompanionSelect = function () {
      _this.navCompanionSelect();
    };
    companion.on('select', this.onNavCompanionSelect);
    // click
    this.on('staticClick', this.onNavStaticClick);
    this.navCompanionSelect(true);
  };
  proto.navCompanionSelect = function (isInstant) {
    // wait for companion & selectedCells first. #8
    var companionCells = this.navCompanion && this.navCompanion.selectedCells;
    if (!companionCells) {
      return;
    }
    // select slide that matches first cell of slide
    var selectedCell = companionCells[0];
    var firstIndex = this.navCompanion.cells.indexOf(selectedCell);
    var lastIndex = firstIndex + companionCells.length - 1;
    var selectIndex = Math.floor(lerp(firstIndex, lastIndex, this.navCompanion.cellAlign));
    this.selectCell(selectIndex, false, isInstant);
    // set nav selected class
    this.removeNavSelectedElements();
    // stop if companion has more cells than this one
    if (selectIndex >= this.cells.length) {
      return;
    }
    var selectedCells = this.cells.slice(firstIndex, lastIndex + 1);
    this.navSelectedElements = selectedCells.map(function (cell) {
      return cell.element;
    });
    this.changeNavSelectedClass('add');
  };
  function lerp(a, b, t) {
    return (b - a) * t + a;
  }
  proto.changeNavSelectedClass = function (method) {
    this.navSelectedElements.forEach(function (navElem) {
      navElem.classList[method]('is-nav-selected');
    });
  };
  proto.activateAsNavFor = function () {
    this.navCompanionSelect(true);
  };
  proto.removeNavSelectedElements = function () {
    if (!this.navSelectedElements) {
      return;
    }
    this.changeNavSelectedClass('remove');
    delete this.navSelectedElements;
  };
  proto.onNavStaticClick = function (event, pointer, cellElement, cellIndex) {
    if (typeof cellIndex == 'number') {
      this.navCompanion.selectCell(cellIndex);
    }
  };
  proto.deactivateAsNavFor = function () {
    this.removeNavSelectedElements();
  };
  proto.destroyAsNavFor = function () {
    if (!this.navCompanion) {
      return;
    }
    this.navCompanion.off('select', this.onNavCompanionSelect);
    this.off('staticClick', this.onNavStaticClick);
    delete this.navCompanion;
  };

  // -----  ----- //

  return Flickity;
});

/*!
 * imagesLoaded v4.1.4
 * JavaScript is all like "You images are done yet or what?"
 * MIT License
 */

(function (window, factory) {
  'use strict';

  // universal module definition

  /*global define: false, module: false, require: false */
  if (typeof define == 'function' && define.amd) {
    // AMD
    define('imagesloaded/imagesloaded', ['ev-emitter/ev-emitter'], function (EvEmitter) {
      return factory(window, EvEmitter);
    });
  } else if ((typeof module === "undefined" ? "undefined" : _typeof(module)) == 'object' && module.exports) {
    // CommonJS
    module.exports = factory(window, require('ev-emitter'));
  } else {
    // browser global
    window.imagesLoaded = factory(window, window.EvEmitter);
  }
})(typeof window !== 'undefined' ? window : void 0,
// --------------------------  factory -------------------------- //

function factory(window, EvEmitter) {
  var $ = window.jQuery;
  var console = window.console;

  // -------------------------- helpers -------------------------- //

  // extend objects
  function extend(a, b) {
    for (var prop in b) {
      a[prop] = b[prop];
    }
    return a;
  }
  var arraySlice = Array.prototype.slice;

  // turn element or nodeList into an array
  function makeArray(obj) {
    if (Array.isArray(obj)) {
      // use object if already an array
      return obj;
    }
    var isArrayLike = _typeof(obj) == 'object' && typeof obj.length == 'number';
    if (isArrayLike) {
      // convert nodeList to array
      return arraySlice.call(obj);
    }

    // array of single index
    return [obj];
  }

  // -------------------------- imagesLoaded -------------------------- //

  /**
   * @param {Array, Element, NodeList, String} elem
   * @param {Object or Function} options - if function, use as callback
   * @param {Function} onAlways - callback function
   */
  function ImagesLoaded(elem, options, onAlways) {
    // coerce ImagesLoaded() without new, to be new ImagesLoaded()
    if (!(this instanceof ImagesLoaded)) {
      return new ImagesLoaded(elem, options, onAlways);
    }
    // use elem as selector string
    var queryElem = elem;
    if (typeof elem == 'string') {
      queryElem = document.querySelectorAll(elem);
    }
    // bail if bad element
    if (!queryElem) {
      console.error('Bad element for imagesLoaded ' + (queryElem || elem));
      return;
    }
    this.elements = makeArray(queryElem);
    this.options = extend({}, this.options);
    // shift arguments if no options set
    if (typeof options == 'function') {
      onAlways = options;
    } else {
      extend(this.options, options);
    }
    if (onAlways) {
      this.on('always', onAlways);
    }
    this.getImages();
    if ($) {
      // add jQuery Deferred object
      this.jqDeferred = new $.Deferred();
    }

    // HACK check async to allow time to bind listeners
    setTimeout(this.check.bind(this));
  }
  ImagesLoaded.prototype = Object.create(EvEmitter.prototype);
  ImagesLoaded.prototype.options = {};
  ImagesLoaded.prototype.getImages = function () {
    this.images = [];

    // filter & find items if we have an item selector
    this.elements.forEach(this.addElementImages, this);
  };

  /**
   * @param {Node} element
   */
  ImagesLoaded.prototype.addElementImages = function (elem) {
    // filter siblings
    if (elem.nodeName == 'IMG') {
      this.addImage(elem);
    }
    // get background image on element
    if (this.options.background === true) {
      this.addElementBackgroundImages(elem);
    }

    // find children
    // no non-element nodes, #143
    var nodeType = elem.nodeType;
    if (!nodeType || !elementNodeTypes[nodeType]) {
      return;
    }
    var childImgs = elem.querySelectorAll('img');
    // concat childElems to filterFound array
    for (var i = 0; i < childImgs.length; i++) {
      var img = childImgs[i];
      this.addImage(img);
    }

    // get child background images
    if (typeof this.options.background == 'string') {
      var children = elem.querySelectorAll(this.options.background);
      for (i = 0; i < children.length; i++) {
        var child = children[i];
        this.addElementBackgroundImages(child);
      }
    }
  };
  var elementNodeTypes = {
    1: true,
    9: true,
    11: true
  };
  ImagesLoaded.prototype.addElementBackgroundImages = function (elem) {
    var style = getComputedStyle(elem);
    if (!style) {
      // Firefox returns null if in a hidden iframe https://bugzil.la/548397
      return;
    }
    // get url inside url("...")
    var reURL = /url\((['"])?(.*?)\1\)/gi;
    var matches = reURL.exec(style.backgroundImage);
    while (matches !== null) {
      var url = matches && matches[2];
      if (url) {
        this.addBackground(url, elem);
      }
      matches = reURL.exec(style.backgroundImage);
    }
  };

  /**
   * @param {Image} img
   */
  ImagesLoaded.prototype.addImage = function (img) {
    var loadingImage = new LoadingImage(img);
    this.images.push(loadingImage);
  };
  ImagesLoaded.prototype.addBackground = function (url, elem) {
    var background = new Background(url, elem);
    this.images.push(background);
  };
  ImagesLoaded.prototype.check = function () {
    var _this = this;
    this.progressedCount = 0;
    this.hasAnyBroken = false;
    // complete if no images
    if (!this.images.length) {
      this.complete();
      return;
    }
    function onProgress(image, elem, message) {
      // HACK - Chrome triggers event before object properties have changed. #83
      setTimeout(function () {
        _this.progress(image, elem, message);
      });
    }
    this.images.forEach(function (loadingImage) {
      loadingImage.once('progress', onProgress);
      loadingImage.check();
    });
  };
  ImagesLoaded.prototype.progress = function (image, elem, message) {
    this.progressedCount++;
    this.hasAnyBroken = this.hasAnyBroken || !image.isLoaded;
    // progress event
    this.emitEvent('progress', [this, image, elem]);
    if (this.jqDeferred && this.jqDeferred.notify) {
      this.jqDeferred.notify(this, image);
    }
    // check if completed
    if (this.progressedCount == this.images.length) {
      this.complete();
    }
    if (this.options.debug && console) {
      console.log('progress: ' + message, image, elem);
    }
  };
  ImagesLoaded.prototype.complete = function () {
    var eventName = this.hasAnyBroken ? 'fail' : 'done';
    this.isComplete = true;
    this.emitEvent(eventName, [this]);
    this.emitEvent('always', [this]);
    if (this.jqDeferred) {
      var jqMethod = this.hasAnyBroken ? 'reject' : 'resolve';
      this.jqDeferred[jqMethod](this);
    }
  };

  // --------------------------  -------------------------- //

  function LoadingImage(img) {
    this.img = img;
  }
  LoadingImage.prototype = Object.create(EvEmitter.prototype);
  LoadingImage.prototype.check = function () {
    // If complete is true and browser supports natural sizes,
    // try to check for image status manually.
    var isComplete = this.getIsImageComplete();
    if (isComplete) {
      // report based on naturalWidth
      this.confirm(this.img.naturalWidth !== 0, 'naturalWidth');
      return;
    }

    // If none of the checks above matched, simulate loading on detached element.
    this.proxyImage = new Image();
    this.proxyImage.addEventListener('load', this);
    this.proxyImage.addEventListener('error', this);
    // bind to image as well for Firefox. #191
    this.img.addEventListener('load', this);
    this.img.addEventListener('error', this);
    this.proxyImage.src = this.img.src;
  };
  LoadingImage.prototype.getIsImageComplete = function () {
    // check for non-zero, non-undefined naturalWidth
    // fixes Safari+InfiniteScroll+Masonry bug infinite-scroll#671
    return this.img.complete && this.img.naturalWidth;
  };
  LoadingImage.prototype.confirm = function (isLoaded, message) {
    this.isLoaded = isLoaded;
    this.emitEvent('progress', [this, this.img, message]);
  };

  // ----- events ----- //

  // trigger specified handler for event type
  LoadingImage.prototype.handleEvent = function (event) {
    var method = 'on' + event.type;
    if (this[method]) {
      this[method](event);
    }
  };
  LoadingImage.prototype.onload = function () {
    this.confirm(true, 'onload');
    this.unbindEvents();
  };
  LoadingImage.prototype.onerror = function () {
    this.confirm(false, 'onerror');
    this.unbindEvents();
  };
  LoadingImage.prototype.unbindEvents = function () {
    this.proxyImage.removeEventListener('load', this);
    this.proxyImage.removeEventListener('error', this);
    this.img.removeEventListener('load', this);
    this.img.removeEventListener('error', this);
  };

  // -------------------------- Background -------------------------- //

  function Background(url, element) {
    this.url = url;
    this.element = element;
    this.img = new Image();
  }

  // inherit LoadingImage prototype
  Background.prototype = Object.create(LoadingImage.prototype);
  Background.prototype.check = function () {
    this.img.addEventListener('load', this);
    this.img.addEventListener('error', this);
    this.img.src = this.url;
    // check if image is already complete
    var isComplete = this.getIsImageComplete();
    if (isComplete) {
      this.confirm(this.img.naturalWidth !== 0, 'naturalWidth');
      this.unbindEvents();
    }
  };
  Background.prototype.unbindEvents = function () {
    this.img.removeEventListener('load', this);
    this.img.removeEventListener('error', this);
  };
  Background.prototype.confirm = function (isLoaded, message) {
    this.isLoaded = isLoaded;
    this.emitEvent('progress', [this, this.element, message]);
  };

  // -------------------------- jQuery -------------------------- //

  ImagesLoaded.makeJQueryPlugin = function (jQuery) {
    jQuery = jQuery || window.jQuery;
    if (!jQuery) {
      return;
    }
    // set local variable
    $ = jQuery;
    // $().imagesLoaded()
    $.fn.imagesLoaded = function (options, callback) {
      var instance = new ImagesLoaded(this, options, callback);
      return instance.jqDeferred.promise($(this));
    };
  };
  // try making plugin
  ImagesLoaded.makeJQueryPlugin();

  // --------------------------  -------------------------- //

  return ImagesLoaded;
});

/*!
 * Flickity imagesLoaded v2.0.0
 * enables imagesLoaded option for Flickity
 */

/*jshint browser: true, strict: true, undef: true, unused: true */

(function (window, factory) {
  // universal module definition
  /*jshint strict: false */ /*globals define, module, require */
  if (typeof define == 'function' && define.amd) {
    // AMD
    define(['flickity/js/index', 'imagesloaded/imagesloaded'], function (Flickity, imagesLoaded) {
      return factory(window, Flickity, imagesLoaded);
    });
  } else if ((typeof module === "undefined" ? "undefined" : _typeof(module)) == 'object' && module.exports) {
    // CommonJS
    module.exports = factory(window, require('flickity'), require('imagesloaded'));
  } else {
    // browser global
    window.Flickity = factory(window, window.Flickity, window.imagesLoaded);
  }
})(window, function factory(window, Flickity, imagesLoaded) {
  'use strict';

  Flickity.createMethods.push('_createImagesLoaded');
  var proto = Flickity.prototype;
  proto._createImagesLoaded = function () {
    this.on('activate', this.imagesLoaded);
  };
  proto.imagesLoaded = function () {
    if (!this.options.imagesLoaded) {
      return;
    }
    var _this = this;
    function onImagesLoadedProgress(instance, image) {
      var cell = _this.getParentCell(image.img);
      _this.cellSizeChange(cell && cell.element);
      if (!_this.options.freeScroll) {
        _this.positionSliderAtSelected();
      }
    }
    imagesLoaded(this.slider).on('progress', onImagesLoadedProgress);
  };
  return Flickity;
});;!function (root, name, make) {
  if (typeof module != 'undefined' && module['exports']) module['exports'] = make();else root[name] = make();
}(this, 'verge', function () {
  var xports = {},
    win = typeof window != 'undefined' && window,
    doc = typeof document != 'undefined' && document,
    docElem = doc && doc.documentElement,
    matchMedia = win['matchMedia'] || win['msMatchMedia'],
    mq = matchMedia ? function (q) {
      return !!matchMedia.call(win, q).matches;
    } : function () {
      return false;
    },
    viewportW = xports['viewportW'] = function () {
      var a = docElem['clientWidth'],
        b = win['innerWidth'];
      return a < b ? b : a;
    },
    viewportH = xports['viewportH'] = function () {
      var a = docElem['clientHeight'],
        b = win['innerHeight'];
      return a < b ? b : a;
    };

  /**
   * Test if a media query is active. Like Modernizr.mq
   * @since 1.6.0
   * @return {boolean}
   */
  xports['mq'] = mq;

  /**
   * Normalized matchMedia
   * @since 1.6.0
   * @return {MediaQueryList|Object}
   */
  xports['matchMedia'] = matchMedia ? function () {
    // matchMedia must be binded to window
    return matchMedia.apply(win, arguments);
  } : function () {
    // Gracefully degrade to plain object
    return {};
  };

  /**
   * @since 1.8.0
   * @return {{width:number, height:number}}
   */
  function viewport() {
    return {
      'width': viewportW(),
      'height': viewportH()
    };
  }
  xports['viewport'] = viewport;

  /**
   * Cross-browser window.scrollX
   * @since 1.0.0
   * @return {number}
   */
  xports['scrollX'] = function () {
    return win.pageXOffset || docElem.scrollLeft;
  };

  /**
   * Cross-browser window.scrollY
   * @since 1.0.0
   * @return {number}
   */
  xports['scrollY'] = function () {
    return win.pageYOffset || docElem.scrollTop;
  };

  /**
   * @param {{top:number, right:number, bottom:number, left:number}} coords
   * @param {number=} cushion adjustment
   * @return {Object}
   */
  function calibrate(coords, cushion) {
    var o = {};
    cushion = +cushion || 0;
    o['width'] = (o['right'] = coords['right'] + cushion) - (o['left'] = coords['left'] - cushion);
    o['height'] = (o['bottom'] = coords['bottom'] + cushion) - (o['top'] = coords['top'] - cushion);
    return o;
  }

  /**
   * Cross-browser element.getBoundingClientRect plus optional cushion.
   * Coords are relative to the top-left corner of the viewport.
   * @since 1.0.0
   * @param {Element|Object} el element or stack (uses first item)
   * @param {number=} cushion +/- pixel adjustment amount
   * @return {Object|boolean}
   */
  function rectangle(el, cushion) {
    el = el && !el.nodeType ? el[0] : el;
    if (!el || 1 !== el.nodeType) return false;
    return calibrate(el.getBoundingClientRect(), cushion);
  }
  xports['rectangle'] = rectangle;

  /**
   * Get the viewport aspect ratio (or the aspect ratio of an object or element)
   * @since 1.7.0
   * @param {(Element|Object)=} o optional object with width/height props or methods
   * @return {number}
   * @link http://w3.org/TR/css3-mediaqueries/#orientation
   */
  function aspect(o) {
    o = null == o ? viewport() : 1 === o.nodeType ? rectangle(o) : o;
    var h = o['height'],
      w = o['width'];
    h = typeof h == 'function' ? h.call(o) : h;
    w = typeof w == 'function' ? w.call(o) : w;
    return w / h;
  }
  xports['aspect'] = aspect;

  /**
   * Test if an element is in the same x-axis section as the viewport.
   * @since 1.0.0
   * @param {Element|Object} el
   * @param {number=} cushion
   * @return {boolean}
   */
  xports['inX'] = function (el, cushion) {
    var r = rectangle(el, cushion);
    return !!r && r.right >= 0 && r.left <= viewportW();
  };

  /**
   * Test if an element is in the same y-axis section as the viewport.
   * @since 1.0.0
   * @param {Element|Object} el
   * @param {number=} cushion
   * @return {boolean}
   */
  xports['inY'] = function (el, cushion) {
    var r = rectangle(el, cushion);
    return !!r && r.bottom >= 0 && r.top <= viewportH();
  };

  /**
   * Test if an element is in the viewport.
   * @since 1.0.0
   * @param {Element|Object} el
   * @param {number=} cushion
   * @return {boolean}
   */
  xports['inViewport'] = function (el, cushion) {
    // Equiv to `inX(el, cushion) && inY(el, cushion)` but just manually do both
    // to avoid calling rectangle() twice. It gzips just as small like this.
    var r = rectangle(el, cushion);
    return !!r && r.bottom >= 0 && r.right >= 0 && r.top <= viewportH() && r.left <= viewportW();
  };
  return xports;
});;"use strict";

function _typeof(o) { "@babel/helpers - typeof"; return _typeof = "function" == typeof Symbol && "symbol" == typeof Symbol.iterator ? function (o) { return typeof o; } : function (o) { return o && "function" == typeof Symbol && o.constructor === Symbol && o !== Symbol.prototype ? "symbol" : typeof o; }, _typeof(o); }
/*! picturefill - v3.0.2 - 2016-02-12
 * https://scottjehl.github.io/picturefill/
 * Copyright (c) 2016 https://github.com/scottjehl/picturefill/blob/master/Authors.txt; Licensed MIT
 */
!function (a) {
  var b = navigator.userAgent;
  a.HTMLPictureElement && /ecko/.test(b) && b.match(/rv\:(\d+)/) && RegExp.$1 < 45 && addEventListener("resize", function () {
    var b,
      c = document.createElement("source"),
      d = function d(a) {
        var b,
          d,
          e = a.parentNode;
        "PICTURE" === e.nodeName.toUpperCase() ? (b = c.cloneNode(), e.insertBefore(b, e.firstElementChild), setTimeout(function () {
          e.removeChild(b);
        })) : (!a._pfLastSize || a.offsetWidth > a._pfLastSize) && (a._pfLastSize = a.offsetWidth, d = a.sizes, a.sizes += ",100vw", setTimeout(function () {
          a.sizes = d;
        }));
      },
      e = function e() {
        var a,
          b = document.querySelectorAll("picture > img, img[srcset][sizes]");
        for (a = 0; a < b.length; a++) d(b[a]);
      },
      f = function f() {
        clearTimeout(b), b = setTimeout(e, 99);
      },
      g = a.matchMedia && matchMedia("(orientation: landscape)"),
      h = function h() {
        f(), g && g.addListener && g.addListener(f);
      };
    return c.srcset = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==", /^[c|i]|d$/.test(document.readyState || "") ? h() : document.addEventListener("DOMContentLoaded", h), f;
  }());
}(window), function (a, b, c) {
  "use strict";

  function d(a) {
    return " " === a || "	" === a || "\n" === a || "\f" === a || "\r" === a;
  }
  function e(b, c) {
    var d = new a.Image();
    return d.onerror = function () {
      A[b] = !1, ba();
    }, d.onload = function () {
      A[b] = 1 === d.width, ba();
    }, d.src = c, "pending";
  }
  function f() {
    M = !1, P = a.devicePixelRatio, N = {}, O = {}, s.DPR = P || 1, Q.width = Math.max(a.innerWidth || 0, z.clientWidth), Q.height = Math.max(a.innerHeight || 0, z.clientHeight), Q.vw = Q.width / 100, Q.vh = Q.height / 100, r = [Q.height, Q.width, P].join("-"), Q.em = s.getEmValue(), Q.rem = Q.em;
  }
  function g(a, b, c, d) {
    var e, f, g, h;
    return "saveData" === B.algorithm ? a > 2.7 ? h = c + 1 : (f = b - c, e = Math.pow(a - .6, 1.5), g = f * e, d && (g += .1 * e), h = a + g) : h = c > 1 ? Math.sqrt(a * b) : a, h > c;
  }
  function h(a) {
    var b,
      c = s.getSet(a),
      d = !1;
    "pending" !== c && (d = r, c && (b = s.setRes(c), s.applySetCandidate(b, a))), a[s.ns].evaled = d;
  }
  function i(a, b) {
    return a.res - b.res;
  }
  function j(a, b, c) {
    var d;
    return !c && b && (c = a[s.ns].sets, c = c && c[c.length - 1]), d = k(b, c), d && (b = s.makeUrl(b), a[s.ns].curSrc = b, a[s.ns].curCan = d, d.res || aa(d, d.set.sizes)), d;
  }
  function k(a, b) {
    var c, d, e;
    if (a && b) for (e = s.parseSet(b), a = s.makeUrl(a), c = 0; c < e.length; c++) if (a === s.makeUrl(e[c].url)) {
      d = e[c];
      break;
    }
    return d;
  }
  function l(a, b) {
    var c,
      d,
      e,
      f,
      g = a.getElementsByTagName("source");
    for (c = 0, d = g.length; d > c; c++) e = g[c], e[s.ns] = !0, f = e.getAttribute("srcset"), f && b.push({
      srcset: f,
      media: e.getAttribute("media"),
      type: e.getAttribute("type"),
      sizes: e.getAttribute("sizes")
    });
  }
  function m(a, b) {
    function c(b) {
      var c,
        d = b.exec(a.substring(m));
      return d ? (c = d[0], m += c.length, c) : void 0;
    }
    function e() {
      var a,
        c,
        d,
        e,
        f,
        i,
        j,
        k,
        l,
        m = !1,
        o = {};
      for (e = 0; e < h.length; e++) f = h[e], i = f[f.length - 1], j = f.substring(0, f.length - 1), k = parseInt(j, 10), l = parseFloat(j), X.test(j) && "w" === i ? ((a || c) && (m = !0), 0 === k ? m = !0 : a = k) : Y.test(j) && "x" === i ? ((a || c || d) && (m = !0), 0 > l ? m = !0 : c = l) : X.test(j) && "h" === i ? ((d || c) && (m = !0), 0 === k ? m = !0 : d = k) : m = !0;
      m || (o.url = g, a && (o.w = a), c && (o.d = c), d && (o.h = d), d || c || a || (o.d = 1), 1 === o.d && (b.has1x = !0), o.set = b, n.push(o));
    }
    function f() {
      for (c(T), i = "", j = "in descriptor";;) {
        if (k = a.charAt(m), "in descriptor" === j) {
          if (d(k)) i && (h.push(i), i = "", j = "after descriptor");else {
            if ("," === k) return m += 1, i && h.push(i), void e();
            if ("(" === k) i += k, j = "in parens";else {
              if ("" === k) return i && h.push(i), void e();
              i += k;
            }
          }
        } else if ("in parens" === j) {
          if (")" === k) i += k, j = "in descriptor";else {
            if ("" === k) return h.push(i), void e();
            i += k;
          }
        } else if ("after descriptor" === j) if (d(k)) ;else {
          if ("" === k) return void e();
          j = "in descriptor", m -= 1;
        }
        m += 1;
      }
    }
    for (var g, h, i, j, k, l = a.length, m = 0, n = [];;) {
      if (c(U), m >= l) return n;
      g = c(V), h = [], "," === g.slice(-1) ? (g = g.replace(W, ""), e()) : f();
    }
  }
  function n(a) {
    function b(a) {
      function b() {
        f && (g.push(f), f = "");
      }
      function c() {
        g[0] && (h.push(g), g = []);
      }
      for (var e, f = "", g = [], h = [], i = 0, j = 0, k = !1;;) {
        if (e = a.charAt(j), "" === e) return b(), c(), h;
        if (k) {
          if ("*" === e && "/" === a[j + 1]) {
            k = !1, j += 2, b();
            continue;
          }
          j += 1;
        } else {
          if (d(e)) {
            if (a.charAt(j - 1) && d(a.charAt(j - 1)) || !f) {
              j += 1;
              continue;
            }
            if (0 === i) {
              b(), j += 1;
              continue;
            }
            e = " ";
          } else if ("(" === e) i += 1;else if (")" === e) i -= 1;else {
            if ("," === e) {
              b(), c(), j += 1;
              continue;
            }
            if ("/" === e && "*" === a.charAt(j + 1)) {
              k = !0, j += 2;
              continue;
            }
          }
          f += e, j += 1;
        }
      }
    }
    function c(a) {
      return k.test(a) && parseFloat(a) >= 0 ? !0 : l.test(a) ? !0 : "0" === a || "-0" === a || "+0" === a ? !0 : !1;
    }
    var e,
      f,
      g,
      h,
      i,
      j,
      k = /^(?:[+-]?[0-9]+|[0-9]*\.[0-9]+)(?:[eE][+-]?[0-9]+)?(?:ch|cm|em|ex|in|mm|pc|pt|px|rem|vh|vmin|vmax|vw)$/i,
      l = /^calc\((?:[0-9a-z \.\+\-\*\/\(\)]+)\)$/i;
    for (f = b(a), g = f.length, e = 0; g > e; e++) if (h = f[e], i = h[h.length - 1], c(i)) {
      if (j = i, h.pop(), 0 === h.length) return j;
      if (h = h.join(" "), s.matchesMedia(h)) return j;
    }
    return "100vw";
  }
  b.createElement("picture");
  var o,
    p,
    q,
    r,
    s = {},
    t = !1,
    u = function u() {},
    v = b.createElement("img"),
    w = v.getAttribute,
    x = v.setAttribute,
    y = v.removeAttribute,
    z = b.documentElement,
    A = {},
    B = {
      algorithm: ""
    },
    C = "data-pfsrc",
    D = C + "set",
    E = navigator.userAgent,
    F = /rident/.test(E) || /ecko/.test(E) && E.match(/rv\:(\d+)/) && RegExp.$1 > 35,
    G = "currentSrc",
    H = /\s+\+?\d+(e\d+)?w/,
    I = /(\([^)]+\))?\s*(.+)/,
    J = a.picturefillCFG,
    K = "position:absolute;left:0;visibility:hidden;display:block;padding:0;border:none;font-size:1em;width:1em;overflow:hidden;clip:rect(0px, 0px, 0px, 0px)",
    L = "font-size:100%!important;",
    M = !0,
    N = {},
    O = {},
    P = a.devicePixelRatio,
    Q = {
      px: 1,
      "in": 96
    },
    R = b.createElement("a"),
    S = !1,
    T = /^[ \t\n\r\u000c]+/,
    U = /^[, \t\n\r\u000c]+/,
    V = /^[^ \t\n\r\u000c]+/,
    W = /[,]+$/,
    X = /^\d+$/,
    Y = /^-?(?:[0-9]+|[0-9]*\.[0-9]+)(?:[eE][+-]?[0-9]+)?$/,
    Z = function Z(a, b, c, d) {
      a.addEventListener ? a.addEventListener(b, c, d || !1) : a.attachEvent && a.attachEvent("on" + b, c);
    },
    $ = function $(a) {
      var b = {};
      return function (c) {
        return c in b || (b[c] = a(c)), b[c];
      };
    },
    _ = function () {
      var a = /^([\d\.]+)(em|vw|px)$/,
        b = function b() {
          for (var a = arguments, b = 0, c = a[0]; (++b in a);) c = c.replace(a[b], a[++b]);
          return c;
        },
        c = $(function (a) {
          return "return " + b((a || "").toLowerCase(), /\band\b/g, "&&", /,/g, "||", /min-([a-z-\s]+):/g, "e.$1>=", /max-([a-z-\s]+):/g, "e.$1<=", /calc([^)]+)/g, "($1)", /(\d+[\.]*[\d]*)([a-z]+)/g, "($1 * e.$2)", /^(?!(e.[a-z]|[0-9\.&=|><\+\-\*\(\)\/])).*/gi, "") + ";";
        });
      return function (b, d) {
        var e;
        if (!(b in N)) if (N[b] = !1, d && (e = b.match(a))) N[b] = e[1] * Q[e[2]];else try {
          N[b] = new Function("e", c(b))(Q);
        } catch (f) {}
        return N[b];
      };
    }(),
    aa = function aa(a, b) {
      return a.w ? (a.cWidth = s.calcListLength(b || "100vw"), a.res = a.w / a.cWidth) : a.res = a.d, a;
    },
    ba = function ba(a) {
      if (t) {
        var c,
          d,
          e,
          f = a || {};
        if (f.elements && 1 === f.elements.nodeType && ("IMG" === f.elements.nodeName.toUpperCase() ? f.elements = [f.elements] : (f.context = f.elements, f.elements = null)), c = f.elements || s.qsa(f.context || b, f.reevaluate || f.reselect ? s.sel : s.selShort), e = c.length) {
          for (s.setupRun(f), S = !0, d = 0; e > d; d++) s.fillImg(c[d], f);
          s.teardownRun(f);
        }
      }
    };
  o = a.console && console.warn ? function (a) {
    console.warn(a);
  } : u, G in v || (G = "src"), A["image/jpeg"] = !0, A["image/gif"] = !0, A["image/png"] = !0, A["image/svg+xml"] = b.implementation.hasFeature("http://www.w3.org/TR/SVG11/feature#Image", "1.1"), s.ns = ("pf" + new Date().getTime()).substr(0, 9), s.supSrcset = "srcset" in v, s.supSizes = "sizes" in v, s.supPicture = !!a.HTMLPictureElement, s.supSrcset && s.supPicture && !s.supSizes && !function (a) {
    v.srcset = "data:,a", a.src = "data:,a", s.supSrcset = v.complete === a.complete, s.supPicture = s.supSrcset && s.supPicture;
  }(b.createElement("img")), s.supSrcset && !s.supSizes ? !function () {
    var a = "data:image/gif;base64,R0lGODlhAgABAPAAAP///wAAACH5BAAAAAAALAAAAAACAAEAAAICBAoAOw==",
      c = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==",
      d = b.createElement("img"),
      e = function e() {
        var a = d.width;
        2 === a && (s.supSizes = !0), q = s.supSrcset && !s.supSizes, t = !0, setTimeout(ba);
      };
    d.onload = e, d.onerror = e, d.setAttribute("sizes", "9px"), d.srcset = c + " 1w," + a + " 9w", d.src = c;
  }() : t = !0, s.selShort = "picture>img,img[srcset]", s.sel = s.selShort, s.cfg = B, s.DPR = P || 1, s.u = Q, s.types = A, s.setSize = u, s.makeUrl = $(function (a) {
    return R.href = a, R.href;
  }), s.qsa = function (a, b) {
    return "querySelector" in a ? a.querySelectorAll(b) : [];
  }, s.matchesMedia = function () {
    return a.matchMedia && (matchMedia("(min-width: 0.1em)") || {}).matches ? s.matchesMedia = function (a) {
      return !a || matchMedia(a).matches;
    } : s.matchesMedia = s.mMQ, s.matchesMedia.apply(this, arguments);
  }, s.mMQ = function (a) {
    return a ? _(a) : !0;
  }, s.calcLength = function (a) {
    var b = _(a, !0) || !1;
    return 0 > b && (b = !1), b;
  }, s.supportsType = function (a) {
    return a ? A[a] : !0;
  }, s.parseSize = $(function (a) {
    var b = (a || "").match(I);
    return {
      media: b && b[1],
      length: b && b[2]
    };
  }), s.parseSet = function (a) {
    return a.cands || (a.cands = m(a.srcset, a)), a.cands;
  }, s.getEmValue = function () {
    var a;
    if (!p && (a = b.body)) {
      var c = b.createElement("div"),
        d = z.style.cssText,
        e = a.style.cssText;
      c.style.cssText = K, z.style.cssText = L, a.style.cssText = L, a.appendChild(c), p = c.offsetWidth, a.removeChild(c), p = parseFloat(p, 10), z.style.cssText = d, a.style.cssText = e;
    }
    return p || 16;
  }, s.calcListLength = function (a) {
    if (!(a in O) || B.uT) {
      var b = s.calcLength(n(a));
      O[a] = b ? b : Q.width;
    }
    return O[a];
  }, s.setRes = function (a) {
    var b;
    if (a) {
      b = s.parseSet(a);
      for (var c = 0, d = b.length; d > c; c++) aa(b[c], a.sizes);
    }
    return b;
  }, s.setRes.res = aa, s.applySetCandidate = function (a, b) {
    if (a.length) {
      var c,
        d,
        e,
        f,
        h,
        k,
        l,
        m,
        n,
        o = b[s.ns],
        p = s.DPR;
      if (k = o.curSrc || b[G], l = o.curCan || j(b, k, a[0].set), l && l.set === a[0].set && (n = F && !b.complete && l.res - .1 > p, n || (l.cached = !0, l.res >= p && (h = l))), !h) for (a.sort(i), f = a.length, h = a[f - 1], d = 0; f > d; d++) if (c = a[d], c.res >= p) {
        e = d - 1, h = a[e] && (n || k !== s.makeUrl(c.url)) && g(a[e].res, c.res, p, a[e].cached) ? a[e] : c;
        break;
      }
      h && (m = s.makeUrl(h.url), o.curSrc = m, o.curCan = h, m !== k && s.setSrc(b, h), s.setSize(b));
    }
  }, s.setSrc = function (a, b) {
    var c;
    a.src = b.url, "image/svg+xml" === b.set.type && (c = a.style.width, a.style.width = a.offsetWidth + 1 + "px", a.offsetWidth + 1 && (a.style.width = c));
  }, s.getSet = function (a) {
    var b,
      c,
      d,
      e = !1,
      f = a[s.ns].sets;
    for (b = 0; b < f.length && !e; b++) if (c = f[b], c.srcset && s.matchesMedia(c.media) && (d = s.supportsType(c.type))) {
      "pending" === d && (c = d), e = c;
      break;
    }
    return e;
  }, s.parseSets = function (a, b, d) {
    var e,
      f,
      g,
      h,
      i = b && "PICTURE" === b.nodeName.toUpperCase(),
      j = a[s.ns];
    (j.src === c || d.src) && (j.src = w.call(a, "src"), j.src ? x.call(a, C, j.src) : y.call(a, C)), (j.srcset === c || d.srcset || !s.supSrcset || a.srcset) && (e = w.call(a, "srcset"), j.srcset = e, h = !0), j.sets = [], i && (j.pic = !0, l(b, j.sets)), j.srcset ? (f = {
      srcset: j.srcset,
      sizes: w.call(a, "sizes")
    }, j.sets.push(f), g = (q || j.src) && H.test(j.srcset || ""), g || !j.src || k(j.src, f) || f.has1x || (f.srcset += ", " + j.src, f.cands.push({
      url: j.src,
      d: 1,
      set: f
    }))) : j.src && j.sets.push({
      srcset: j.src,
      sizes: null
    }), j.curCan = null, j.curSrc = c, j.supported = !(i || f && !s.supSrcset || g && !s.supSizes), h && s.supSrcset && !j.supported && (e ? (x.call(a, D, e), a.srcset = "") : y.call(a, D)), j.supported && !j.srcset && (!j.src && a.src || a.src !== s.makeUrl(j.src)) && (null === j.src ? a.removeAttribute("src") : a.src = j.src), j.parsed = !0;
  }, s.fillImg = function (a, b) {
    var c,
      d = b.reselect || b.reevaluate;
    a[s.ns] || (a[s.ns] = {}), c = a[s.ns], (d || c.evaled !== r) && ((!c.parsed || b.reevaluate) && s.parseSets(a, a.parentNode, b), c.supported ? c.evaled = r : h(a));
  }, s.setupRun = function () {
    (!S || M || P !== a.devicePixelRatio) && f();
  }, s.supPicture ? (ba = u, s.fillImg = u) : !function () {
    var c,
      d = a.attachEvent ? /d$|^c/ : /d$|^c|^i/,
      e = function e() {
        var a = b.readyState || "";
        f = setTimeout(e, "loading" === a ? 200 : 999), b.body && (s.fillImgs(), c = c || d.test(a), c && clearTimeout(f));
      },
      f = setTimeout(e, b.body ? 9 : 99),
      g = function g(a, b) {
        var c,
          d,
          e = function e() {
            var f = new Date() - d;
            b > f ? c = setTimeout(e, b - f) : (c = null, a());
          };
        return function () {
          d = new Date(), c || (c = setTimeout(e, b));
        };
      },
      h = z.clientHeight,
      i = function i() {
        M = Math.max(a.innerWidth || 0, z.clientWidth) !== Q.width || z.clientHeight !== h, h = z.clientHeight, M && s.fillImgs();
      };
    Z(a, "resize", g(i, 99)), Z(b, "readystatechange", e);
  }(), s.picturefill = ba, s.fillImgs = ba, s.teardownRun = u, ba._ = s, a.picturefillCFG = {
    pf: s,
    push: function push(a) {
      var b = a.shift();
      "function" == typeof s[b] ? s[b].apply(s, a) : (B[b] = a[0], S && s.fillImgs({
        reselect: !0
      }));
    }
  };
  for (; J && J.length;) a.picturefillCFG.push(J.shift());
  a.picturefill = ba, "object" == (typeof module === "undefined" ? "undefined" : _typeof(module)) && "object" == _typeof(module.exports) ? module.exports = ba : "function" == typeof define && define.amd && define("picturefill", function () {
    return ba;
  }), s.supPicture || (A["image/webp"] = e("image/webp", "data:image/webp;base64,UklGRkoAAABXRUJQVlA4WAoAAAAQAAAAAAAAAAAAQUxQSAwAAAABBxAR/Q9ERP8DAABWUDggGAAAADABAJ0BKgEAAQADADQlpAADcAD++/1QAA=="));
}(window, document);;"use strict";

/**
 * Global variables and objects
 */

var html = document.getElementsByTagName('html')[0];
var body = document.body;

/**
 * Breakpoints
 *
 * @type     {Object}
 */
var breakpoints = {
  mobile: 600,
  tablet: 760,
  large: 860,
  desktop: 1020
};

/**
 * Site sections
 *
 * @type     {Object}
 */
var site = {
  site: document.querySelector('.site'),
  header: document.querySelector('.site-header'),
  main: document.querySelector('.site-main'),
  footer: document.querySelector('.site-footer')
};

/**
 * Menu toggle
 *
 * @type     {Object}
 * @property {HTMLElement} toggle     - Menu button
 * @property {HTMLElement} navigation - Menu container
 */
var menu = {
  toggle: document.querySelectorAll('.js-menu-toggle'),
  navigation: document.getElementById('js-menu'),
  text: document.querySelector('.js-menu-toggle .button__text')
};

/**
 * Search toggle
 *
 * @type     {Object}
 * @property {HTMLElement} toggle     - Search button
 * @property {HTMLElement} navigation - Search container
 */
var search = {
  toggle: document.querySelectorAll('.js-search-toggle')[0],
  close: document.getElementById('js-search-toggle-inner'),
  navigation: document.getElementById('js-search'),
  text: document.querySelector('.js-search-toggle .button__text')
};

/**
 * Pages-in toggle
 *
 * @type     {Object}
 * @property {HTMLElement} toggle     - Pages in button
 * @property {HTMLElement} navigation - Pages in list
 */
var pagesIn = {
  toggle: document.querySelectorAll('.js-pages-in-toggle'),
  navigation: document.getElementById('pages-in-list')
};

/**
 * All header toggles
 *
 * @property {HTMLElement} toggle     - Toggle buttons
 */
var headerToggles = site.header.querySelectorAll('.js-toggle');

/**
 * Viewport widths
 *
 * @type     {Object}
 */
var viewports = {
  width: verge.viewportW(),
  height: verge.viewportH()
};

/**
 * iOSDevice
 *
 * @type     {Boolean}
 */
var iOSDevice = !!navigator.platform.match(/iPhone|iPod|iPad/);

/**
 * Embedded Maps
 *
 */
var map = null;
var embeddedMaps = site.main.querySelectorAll('.map');
var skipEmbeddedMapsForwards = site.main.querySelectorAll('.js-map-skip-forwards');
var skipEmbeddedMapsBackwards = site.main.querySelectorAll('.js-map-skip-backwards');

/**
 * jQuery
 */
var $siteMain = $(site.main);
var $forms = $siteMain.find('.form');
var $body = $(body);
var $html = $(html);
var $navigation = $(menu.navigation);;"use strict";

function debounce(func, wait, immediate) {
  'use strict';

  var timeout;
  return function () {
    var context = this,
      args = arguments;
    var later = function later() {
      timeout = null;
      if (!immediate) func.apply(context, args);
    };
    var callNow = immediate && !timeout;
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
    if (callNow) func.apply(context, args);
  };
}
;;"use strict";

/**
 * More performant forEach function
 *
 * @param {Array}    array    - The array / node list
 * @param {Function} callback - The callback
 */
function forEach(array, callback, scope) {
  for (var i = 0; i < array.length; i++) {
    callback.call(scope, i, array[i]); // passes back stuff we need
  }
}

;

/**
 * Calculates the height of a given element.
 *
 * @param {HTMLElement} elem - The element
 *
 * @return {string} The height in px.
 */
function getHeight(elem) {
  if (!elem) return;
  var elemHeight = elem.scrollHeight + 'px';
  return elemHeight;
}
;

/**
 * Set a min-height on pages with minimal content
 *
 * 100vh doesn't account for the browser controls on some devices.
 * So we need to measure min-height using javascript.
 *
 */
var setSiteMinHeight = debounce(function () {
  var $site = $(site.site),
    $siteHeight = $site.innerHeight(),
    newMinHeight = 'calc(100vh - ' + ($siteHeight - viewports.height) + 'px)';
  if (viewports.height === $siteHeight) return;
  $site.css({
    'min-height': newMinHeight
  });

  // After the calculation has been made, remove the inline calc style IF the site content is still larger than the viewport.
  $siteHeight = $site.innerHeight();
  if ($siteHeight > viewports.height) {
    $site.css({
      'min-height': ''
    });
  }
}, 30);

/**
 * Scroll Lock
 *
 * This function is applied to lock the window scrolling.
 * This should be applied when showing popups and full height models to allow the user to scroll the top layer.
 *
 * Call using scrollLock() to lock and scrollLock(false) to unlock;
 *
 */
function scrollLock() {
  var lockingScroll = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : true;
  if (!$(site.site).length) return;
  if (lockingScroll == true) {
    $(site.site).css('top', -$(window).scrollTop());
    $html.attr('data-scroll-lock', 'true');
  } else {
    if (!$html.attr('data-scroll-lock').length) return;
    var resetScroll = parseInt($(site.site).css('top')) * -1;
    $html.removeAttr('data-scroll-lock');
    $(site.site).css('top', 'auto');
    $('html, body').animate({
      scrollTop: resetScroll
    }, 0);
  }
}
;

/**
 * Scrolls to element.
 *
 * Immediately invoked function expression
 *
 * Apply data attribute 'data-scroll-to' to an element button with an ID of
 * the selector you want to scroll to.
 *
 * Uses jQuery selectors as 'animate' isn't widely
 * supported with vanilla JS.
 */
(function () {
  $('[data-scroll-to]').on('click', function (event) {
    var $this = $(this),
      targetData = $this.attr('data-scroll-to'),
      $target = $(targetData);
    if ($target.offset() === undefined) return;
    $('html, body').animate({
      scrollTop: $target.offset().top
    }, 500);
  });
})();

/**
 * Resets the tabbing focus
 *
 * Immediately invoked function expression
 *
 * Apply data attribute to a hidden button with an ID of
 * the selector you want to focus to.
 */
(function () {
  $('[data-focus]').on('focus', function () {
    var id = $(this).attr('data-focus');
    $('#' + id).focus();
  });
})();

/*
 * Match height using data attribute
 *
 * <ul class="list" data-matchHeight=".list__item">
 *      <li class="list__item">
 *      </li>
 * </ul>
 */
(function () {
  $('[data-matchHeight]').each(function () {
    var $this = $(this);
    var matchHeightTarget = $this.attr('data-matchHeight');
    $this.find(matchHeightTarget).matchHeight();
  });
  $('[data-matchHeight-parent]').each(function () {
    var $this = $(this);
    var $matchHeightParent = $this.closest($this.attr('data-matchHeight-parent'));
    var $matchHeightTargetObj = $matchHeightParent.find($this.attr('data-matchHeight-with'));
    if (!$matchHeightTargetObj.length) {
      return;
    }
    $this.add($matchHeightTargetObj).matchHeight();
  });
})();;"use strict";

/*
*   Custom version of a11y-toggle - https://github.com/edenspiekermann/a11y-toggle
*
*   Full docs here: http://edenspiekermann.github.io/a11y-toggle/
*
*   Example to watch for callback events, do the following:
*   <button class="button" data-a11y-toggle="target" data-a11y-callback="targetCallback"></button>
*
*   To avoid duplication of the 'DOMContentLoaded' listener, initA11yToggle() is now called from within main.js
*   If you do not want to reinitialise everything, you can pass a context to the a11yToggle function which will be used as a root for .querySelectorAll.
*   i.e. window.a11yToggle(myContainer);
*
*   Initialisation event listener:
*
*   $(window).on('a11y-toggle:targetCallback', function(event) {
*     console.log('a11y-toggle callback loaded');
*   });
*
*   Hide event listener:
*
*   $(window).on('a11y-toggle-hide:targetCallback', function(event) {
*     console.log('a11y-toggle callback hide');
*   });
*
*   Show event listener:
*
*   $(window).on('a11y-toggle-show:targetCallback', function(event) {
*     console.log('a11y-toggle callback show');
*   });
*
*/
var initA11yToggle = function initA11yToggle() {};
(function () {
  'use strict';

  var internalId = 0;
  var togglesMap = {};
  var targetsMap = {};
  function $(selector, context) {
    return Array.prototype.slice.call((context || document).querySelectorAll(selector));
  }
  function getClosestToggle(element) {
    if (element.closest) {
      return element.closest('[data-a11y-toggle]');
    }
    while (element) {
      if (element.nodeType === 1 && element.hasAttribute('data-a11y-toggle')) {
        return element;
      }
      element = element.parentNode;
    }
    return null;
  }
  function handleToggle(toggle) {
    var target = toggle && targetsMap[toggle.getAttribute('aria-controls')];
    if (!target) {
      return false;
    }
    var toggles = togglesMap['#' + target.id];
    var isExpanded = target.getAttribute('aria-hidden') === 'false';
    target.setAttribute('aria-hidden', isExpanded);
    toggles.forEach(function (toggle) {
      toggle.setAttribute('aria-expanded', !isExpanded);
    });
    if (toggle.hasAttribute('data-a11y-callback')) {
      var toggleCallbackEvent = document.createEvent('Event');
      if (isExpanded) {
        toggleCallbackEvent.initEvent('a11y-toggle-hide:' + toggle.getAttribute('data-a11y-callback'), true, true);
      } else {
        toggleCallbackEvent.initEvent('a11y-toggle-show:' + toggle.getAttribute('data-a11y-callback'), true, true);
      }
      window.dispatchEvent(toggleCallbackEvent);
    }
  }
  initA11yToggle = function initA11yToggle(context) {
    togglesMap = $('[data-a11y-toggle]', context).reduce(function (acc, toggle) {
      var selector = '#' + toggle.getAttribute('data-a11y-toggle');
      acc[selector] = acc[selector] || [];
      acc[selector].push(toggle);
      return acc;
    }, togglesMap);
    var targets = Object.keys(togglesMap);
    targets.length && $(targets).forEach(function (target) {
      var toggles = togglesMap['#' + target.id];
      var isExpanded = target.hasAttribute('data-a11y-toggle-open');
      var labelledby = [];
      toggles.forEach(function (toggle) {
        toggle.id || toggle.setAttribute('id', 'a11y-toggle-' + internalId++);
        toggle.setAttribute('aria-controls', target.id);
        toggle.setAttribute('aria-expanded', isExpanded);
        labelledby.push(toggle.id);
        if (toggle.hasAttribute('data-a11y-callback')) {
          var toggleInit = document.createEvent('Event');
          toggleInit.initEvent('a11y-toggle:' + toggle.getAttribute('data-a11y-callback'), true, true);
          window.dispatchEvent(toggleInit);
        }
      });
      target.setAttribute('aria-hidden', !isExpanded);
      target.setAttribute('a11y-toggle', true);
      targetsMap[target.id] = target;
    });
  };
  document.addEventListener('click', function (event) {
    var toggle = getClosestToggle(event.target);
    handleToggle(toggle);
  });
  window && (window.a11yToggle = initA11yToggle);
})();;"use strict";

(function () {
  // a11y-toggle connected toggle functions
  // ======================================

  function collapse(toggle) {
    var id = toggle.getAttribute('data-a11y-toggle');
    var collapsibleBox = document.getElementById(id);
    collapsibleBox.setAttribute('aria-hidden', true);
    toggle.setAttribute('aria-expanded', false);
  }
  ;
  function getToggleFromTarget(element) {
    while (!element.hasAttribute('data-a11y-toggle')) {
      element = element.parentNode;
    }
    return element;
  }
  ;
  function collapseAll(event) {
    groupedToggles.filter(function (toggle) {
      return toggle !== getToggleFromTarget(event.target);
    }).forEach(collapse);
  }
  ;
  var groupedToggles = Array.prototype.slice.call(document.querySelectorAll('.connected-toggles [data-a11y-toggle]'));
  groupedToggles.forEach(function (toggle) {
    toggle.addEventListener('click', collapseAll);
  });
  $('a[data-a11y-toggle]').on('click', function (event) {
    event.preventDefault();
  });
})();;"use strict";

// Custom file upload form fields
// ========================================================
// See demo at http://tympanus.net/codrops/2015/09/15/styling-customizing-file-inputs-smart-way/
// ========================================================
(function () {
  if (!$forms.length) return;
  $forms.find('.form__field--upload, .form__field--image-upload').each(function () {
    var $input = $(this),
      $label = $input.closest('.form__control').find('.form__label'),
      labelVal = $label.text(),
      clonedLabelClass = 'form__label--upload';

    // Only apply the following javascript if we're NOT using dropzone
    if (!$input.parent('.form__component--file').length && !$input.parent('.form__component--image-upload').length) return;
    if ($(this).hasClass('form__field--image-upload')) {
      clonedLabelClass = 'form__label--image-upload';
    }
    $input.after($label.clone().addClass(clonedLabelClass));
    $label.replaceWith(function () {
      return '<span class="form__label">' + this.innerHTML + '</span>';
    });
    $label = $input.next('.form__label');
    $input.on('change', function (event) {
      var fileName = '';
      if (event.target.value) {
        fileName = event.target.value.split('\\').pop();
      }
      if (fileName !== '') {
        $label.text(fileName);
      } else {
        $label.text(labelVal);
      }
    });
    $input.on('focus', function () {
      $input.addClass('has-focus');
    }).on('focusout', function () {
      $input.removeClass('has-focus');
    });
  });
})();;"use strict";

/**
 * Toggles elements between desktop and mobile
 *
 * Useful if elements need to be shown
 * on desktop and hidden on mobile
 *
 * Add on DOMContentLoaded and Resize
 *
 * @param {HTMLElement} $elem   - The element
 * @param {HTMLElement} $toggle - The toggle
 *
 * @return {function} A debounce function
 */
function toggleMobileSwap($elem, $toggle, breakpoint) {
  var resize = arguments.length > 3 && arguments[3] !== undefined ? arguments[3] : false;
  if (!$elem) return;
  if (!$toggle) return;
  breakpoint = typeof breakpoint === 'undefined' ? breakpoints.mobile : breakpoint;
  jQuery.extend(verge);
  if (verge.viewportW() >= breakpoint) {
    $elem.setAttribute('aria-hidden', 'false');
    $elem.setAttribute('data-toggle-mobile-swap', 'above-' + breakpoint);
    [].forEach.call($toggle, function ($button) {
      $button.setAttribute('aria-expanded', 'true');
    });
  } else {
    if (resize === false) {
      $elem.setAttribute('data-toggle-mobile-swap', 'below-' + breakpoint);
    }
    if ($elem.getAttribute('data-toggle-mobile-swap') === 'above-' + breakpoint) {
      $elem.setAttribute('aria-hidden', 'true');
      [].forEach.call($toggle, function ($button) {
        $button.setAttribute('aria-expanded', 'false');
      });
      $elem.setAttribute('data-toggle-mobile-swap', 'below-' + breakpoint);
    }
  }
  return debounce(function () {
    toggleMobileSwap($elem, $toggle, breakpoint, resize);
  }, 100);
}
;;"use strict";

var navigation = function () {
  /**
   * Toggle Menu.
   *
   * @param {Object} toggleType - menu / search / pagesIn
   *
   * Refer to globals.js for properties within these objects
   */
  var menuToggle = function menuToggle(toggleType) {
    /**
     * Looping through toggles in case there are multiple
     * buttons toggling the same content
     */
    [].forEach.call(toggleType.toggle, function (elem) {
      elem.addEventListener('click', function () {
        if (toggleType.navigation.getAttribute('aria-hidden') === 'true') {
          openMenu(toggleType);
        } else {
          closeMenu(toggleType);
        }
      });
    });
  };

  /**
   * Opens the menu.
   * If Menu is closed, add class
   *
   * @param {Object} toggleType  - passed from 'menuToggle()'
   */
  var openMenu = function openMenu(toggleType) {
    // scrollLock(); // Lock scroll

    setTimeout(function () {
      toggleType.navigation.classList.add('is-open');
      body.classList.add('menu-open');
    }, 5);
  };

  /**
   * Closes the menu.
   * If Menu is open, remove class
   *
   * @param {Object} toggleType  - passed from 'menuToggle()'
   */
  var closeMenu = function closeMenu(toggleType) {
    // scrollLock(false); // Unlock scroll lock

    setTimeout(function () {
      toggleType.navigation.classList.remove('is-open');
      body.classList.remove('menu-open');
    }, 5);
  };

  /**
   * Close all menus.
   *
   * @param {HTMLElement} elem - The toggle button
   *
   * Argument is passed from forEach in 'menuToggle()'
   */
  var closeAllMenus = function closeAllMenus(elem) {
    if (elem.getAttribute('aria-expanded') === 'false') {
      [].forEach.call(headerToggles, function (toggle) {
        var containerClass = toggle.getAttribute('data-a11y-toggle'),
          container = document.getElementById(containerClass);
        toggle.setAttribute('aria-expanded', 'false');
        container.setAttribute('aria-hidden', 'true');
        container.classList.remove('is-open');
        body.classList.remove('menu-open');
      });
    }
  };

  /**
   * Toggle the search form in header
   */
  var searchToggle = function searchToggle() {
    search.navigation.classList.toggle('is-active');
    var searchExpanded = search.navigation.classList.contains('is-active');
    if (searchExpanded) {
      setTimeout(function () {
        site.site.classList.add('search-is-open');
        search.navigation.classList.add('is-open');
        body.classList.add('search-is-open');
      }, 50);
    } else {
      setTimeout(function () {
        site.site.classList.remove('search-is-open');
        search.navigation.classList.remove('is-open');
        body.classList.remove('search-is-open');
      }, 200);
    }
  };

  /**
   * Exposes the methods
   */
  return {
    toggle: menuToggle,
    searchToggle: searchToggle
  };
}();;"use strict";

function _typeof(o) { "@babel/helpers - typeof"; return _typeof = "function" == typeof Symbol && "symbol" == typeof Symbol.iterator ? function (o) { return typeof o; } : function (o) { return o && "function" == typeof Symbol && o.constructor === Symbol && o !== Symbol.prototype ? "symbol" : typeof o; }, _typeof(o); }
//  Siteimprove fixes for embedded maps
// ========================================================

function initMaps() {
  // ORBIT-130 - We will no longer try to fix Siteimprove errors on Google Maps
  // https://issuetracker.google.com/issues/69541792
  // Advice for clients to conform with WCAG 2.1 AA standard is to provide text alternatives for the information in the map.
  return;
}
function skipMaps() {
  if ((typeof skipEmbeddedMapsForwards === "undefined" ? "undefined" : _typeof(skipEmbeddedMapsForwards)) !== 'object' || (typeof skipEmbeddedMapsBackwards === "undefined" ? "undefined" : _typeof(skipEmbeddedMapsBackwards)) !== 'object') {
    return;
  }
  var $skipMapButtonForwards = $(skipEmbeddedMapsForwards);
  var $skipMapButtonBackwards = $(skipEmbeddedMapsBackwards);
  var $skipMapButtons = $skipMapButtonForwards.add($skipMapButtonBackwards);
  $skipMapButtons.focus(function () {
    $(this).removeClass('visually-hidden');
  });
  $skipMapButtons.blur(function () {
    $(this).addClass('visually-hidden');
  });
  $skipMapButtons.on('click', function (event) {
    event.preventDefault();
    var $thisButton = $(this),
      $parentWrapper = $thisButton.closest('.form__component--google-map, .form__component--google_map, .form__component--esri, .form__component--location, .definition__content--google-map, .in-your-area-results');
    if ($thisButton.hasClass('js-map-skip-forwards')) {
      var $targetButton = $parentWrapper.find('.js-map-skip-backwards');
    } else {
      var $targetButton = $parentWrapper.find('.js-map-skip-forwards');
    }
    if (!$targetButton.length) return;
    $targetButton.focus();
  });
};'use strict';

/*
 * CAROUSEL
 * ==========
 *
 * Uses Flickity v.^2 – https://flickity.metafizzy.co/options.html
 * Includes customisations to mimic the functionality of https://www.w3.org/WAI/tutorials/carousels/working-example/
 *
 * Example:
 *
 * carouselInit('.js-carousel', '.slide');
 *
 * Options (can be altered in the markup):
 *
 * <div class="carousel js-carousel" data-carousel-title="My Carousel"> // A descriptive name of the carousel for screenreaders. Will default to the first H1, H2 or .widget__heading - with "Slideshow X" as a fallback
 *
 * <div class="carousel js-carousel" data-carousel-autoplay="true">
 * OR
 * <div class="carousel js-carousel" data-carousel-autoplay="1500"> (in milliseconds)
 *
 * <div class="carousel js-carousel" data-carousel-dots="false"> // To remove the dots
 * OR
 * <div class="carousel js-carousel" data-carousel-dots="$x $y $stack"> // Optional CSS overrides - positions the dots 'center bottom horizontal' (default), 'right top vertical', 'left bottom horizontal'
 *
 * <div class="carousel js-carousel" data-carousel-arrows="false"> // To remove the previous and next buttons
 * OR
 * <div class="carousel js-carousel" data-carousel-arrows="$x $y"> // Optional CSS overrides - positions the arrows 'opposite center' (default), 'right top', 'left bottom'
 *
 * <div class="carousel js-carousel" data-carousel-draggable="false"> // disable flickity's draggable option: https://flickity.metafizzy.co/options.html#draggable
 *
 * <div class="carousel js-carousel" data-carousel-adaptive-height="true"> // enable flickity's adaptive height option: https://flickity.metafizzy.co/options.html#adaptiveheight
 *
*/
function pauseCurrentCarousel(element) {
  $(element).closest('.flickity-enabled').flickity('stopPlayer');
}

// Add text to buttons
function flickityPaginationText($el, carouselName, autoPlaySpeed) {
  $el.find('.flickity-prev-next-button.next').attr('aria-label', 'Next slide: ' + carouselName).append('<span class="visually-hidden">Next slide: ' + carouselName + '</span>');
  $el.find('.flickity-prev-next-button.previous').attr('aria-label', 'Previous slide: ' + carouselName).append('<span class="visually-hidden">Previous slide: ' + carouselName + '</span>');
  $el.find('.flickity-button-icon').attr({
    'preserveAspectRatio': 'xMinYMid',
    'aria-hidden': 'true',
    'focusable': 'false'
  });
  if (autoPlaySpeed) {
    $el.find('.flickity-page-dots').append('<li class="carousel__play-pause-wrapper"><button class="carousel__play-pause"><span class="visually-hidden"><span class="play-pause">Pause</span> ' + carouselName + '</span></button></li>');
  }
}
function wrapFlickityPageDots($currentCarousel, showDots, carouselName, carouselSlideClass, slideTitleClass) {
  if (!showDots || !$currentCarousel.length) return;
  var $pageDots = $currentCarousel.find('.flickity-page-dots'),
    $dots = $pageDots.find('.dot'),
    slideTitleClass = typeof slideTitleClass !== 'undefined' ? slideTitleClass : '.carousel__heading';
  $pageDots.wrap('<div class="flickity-page-dots-wrapper"></div>');
  $dots.removeAttr('aria-label').each(function (index) {
    var $dot = $(this),
      dotText = 'Slide ' + (index + 1),
      $targetSlideHeading = $currentCarousel.find(carouselSlideClass + ':eq(' + index + ')').find(slideTitleClass).text();
    if ($targetSlideHeading.length) {
      dotText += ': ' + $targetSlideHeading;
    }
    var $newButton = $('<button class="flickity-page-dots__button"><span class="visually-hidden">' + dotText + '</span></button>');
    $dot.append($newButton);
    $newButton.on('click', function (event) {
      event.preventDefault();
      $(this).closest('.dot').trigger('click');
      $currentCarousel.find('.carousel__play-pause').addClass('paused');
      $currentCarousel.find('.carousel__play-pause .play-pause').text('Play');
    });
  });
}
function wrapFlickityPrevNextButtons($currentCarousel, showArrows) {
  if (!showArrows || !$currentCarousel.length) return;
  var $prevButton = $currentCarousel.find('.flickity-prev-next-button.previous'),
    $nextButton = $currentCarousel.find('.flickity-prev-next-button.next'),
    $viewport = $currentCarousel.find('.flickity-viewport');
  $prevButton.add($nextButton).wrapAll('<div class="flickity-buttons-wrapper"></div>');
  $prevButton.insertAfter($nextButton); // Flip the tabbing order so that the next button comes first()
  $currentCarousel.find('.flickity-buttons-wrapper').insertBefore($viewport); // Move the buttons before the content in the tabbing order
  $currentCarousel.parent().attr('aria-label', 'carousel').attr('role', 'region');
}
function carouselTabbingControl($currentCarousel, index, carouselSlideClass) {
  if (!$currentCarousel.length) return;
  var carouselSlideClass = typeof carouselSlideClass !== 'undefined' ? carouselSlideClass : '.slide',
    $slides = $currentCarousel.find(carouselSlideClass),
    $slidesSelected = $currentCarousel.find(carouselSlideClass + '.is-selected'),
    $slideLinks = $slides.find('a, button, input:not([type="hidden"]), textarea, select'),
    $pageDotWrapper = $currentCarousel.find('.flickity-page-dots-wrapper');
  $slideLinks.attr('tabindex', '-1');
  $slidesSelected.find('a, button, input:not([type="hidden"]), textarea, select').removeAttr('tabindex');
  $pageDotWrapper.find('.flickity-page-dots__button').removeAttr('disabled tabindex');
  $pageDotWrapper.find('.dot.is-selected .flickity-page-dots__button').attr({
    'disabled': '',
    'tabindex': -1
  });
}

/*
 * If update is false (default), create a new aria-live region for the carousel, or re-use one that is in the markup with the classname .js-aria-live
 * If update is set to true then amend the aria-live message to read "Now viewing slide X of X"
 *
*/
function carouselAriaLive() {
  var update = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : false;
  var $ariaLive = arguments.length > 1 ? arguments[1] : undefined;
  var carouselName = arguments.length > 2 ? arguments[2] : undefined;
  var carouselId = arguments.length > 3 ? arguments[3] : undefined;
  var $currentCarousel = arguments.length > 4 ? arguments[4] : undefined;
  var slideCount = arguments.length > 5 ? arguments[5] : undefined;
  var flktyStandard = arguments.length > 6 ? arguments[6] : undefined;
  if (!$currentCarousel.length || slideCount < 2 || typeof carouselName === 'undefined') return;
  if (!update) {
    // If aria live element is detected in the markup, use that. Otherwise create one.
    if (!$ariaLive.length) {
      $ariaLive = $('<div class="carousel__aria-live js-aria-live" id="slideshow-' + carouselId + '" aria-live="polite" aria-atomic="true" role="status">Now viewing slide <span class="js-aria-live__text">1 of ' + slideCount + '</span>: ' + carouselName + '</div>');
      $currentCarousel.prepend($ariaLive);
    }
    return $ariaLive;
  }
  if (typeof flktyStandard == 'undefined') return $ariaLive;
  $ariaLive.find('.js-aria-live__text').html(flktyStandard.selectedIndex + 1 + ' of ' + flktyStandard.slides.length);
  return $ariaLive;
}
function carouselInit(carouselClass, carouselSlideClass) {
  var $carousels = $(carouselClass),
    carouselSlideClass = typeof carouselSlideClass !== 'undefined' ? carouselSlideClass : '.slide';
  if (!$carousels.length) return;
  $carousels.each(function (index) {
    var $currentCarousel = $(this),
      carouselId = index + 1,
      slideCount = $currentCarousel.find(carouselSlideClass).length,
      autoPlaySpeed = typeof $currentCarousel.attr('data-carousel-autoplay') !== 'undefined' ? $currentCarousel.attr('data-carousel-autoplay') : false,
      adaptiveHeight = typeof $currentCarousel.attr('data-carousel-adaptive-height') !== 'undefined' ? $currentCarousel.attr('data-carousel-adaptive-height') : false,
      showDots = $currentCarousel.attr('data-carousel-dots') === 'false' ? false : true,
      showArrows = $currentCarousel.attr('data-carousel-arrows') === 'false' ? false : true,
      draggable = $currentCarousel.attr('data-carousel-draggable') === 'false' ? false : true,
      $ariaLive = $currentCarousel.find('.js-aria-live');
    if ($currentCarousel.parent('code').length || $currentCarousel.parent('pre').length) return;
    if (typeof $currentCarousel.attr('data-carousel-title') === 'undefined') {
      var fallbackTitle = $currentCarousel.add($currentCarousel.closest('.widget')).find('h1, h2, .widget__heading').first().text().trim();
      var carouselName = typeof fallbackTitle === 'undefined' ? 'Slideshow ' + carouselId : fallbackTitle;
    } else {
      var carouselName = $currentCarousel.attr('data-carousel-title');
    }
    if (slideCount < 2) return;
    $ariaLive = carouselAriaLive(false, $ariaLive, carouselName, carouselId, $currentCarousel, slideCount);
    $currentCarousel.on('ready.flickity', function () {
      wrapFlickityPageDots($currentCarousel, showDots, carouselName);
      wrapFlickityPrevNextButtons($currentCarousel, showArrows);
      carouselTabbingControl($currentCarousel, 0, carouselSlideClass);
    });
    $currentCarousel.on('select.flickity', function (event, index) {
      carouselTabbingControl($currentCarousel, index, carouselSlideClass);
      $ariaLive = carouselAriaLive(true, $ariaLive, carouselName, carouselId, $currentCarousel, slideCount, flktyStandard);

      //Update text nav if present
      if ($textNavigationContainer) {
        $($textNavigation).removeClass('active').attr('disabled', false);
        $textNavigation.eq(index).addClass('active').attr('disabled', true);
      }
    });

    //Check for reduced motion
    var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)') === true || window.matchMedia('(prefers-reduced-motion: reduce)').matches === true;
    $currentCarousel.flickity({
      accessibility: false,
      adaptiveHeight: adaptiveHeight,
      autoPlay: autoPlaySpeed,
      cellSelector: carouselSlideClass,
      draggable: draggable,
      friction: reducedMotion ? 0.15 : 0.8,
      imagesLoaded: true,
      pageDots: showDots,
      prevNextButtons: showArrows,
      selectedAttraction: reducedMotion ? 0.01 : 0.2,
      wrapAround: true
    });
    var flktyStandard = $currentCarousel.data('flickity'),
      $flickitySlider = $currentCarousel.find('.flickity-slider'),
      $slideLinks = $currentCarousel.find('a, iframe');
    flickityPaginationText($currentCarousel, carouselName, autoPlaySpeed);
    $currentCarousel.find('.carousel__play-pause').on('click', function (event) {
      var $this = $(this);
      event.preventDefault();
      if ($this.hasClass('paused')) {
        $currentCarousel.flickity('playPlayer');
        $this.removeClass('paused');
        $this.find('.play-pause').text('Pause');
      } else {
        $currentCarousel.flickity('stopPlayer');
        $this.addClass('paused');
        $this.find('.play-pause').text('Play');
      }
    });

    //Set up listeners for the text nav if it exists
    var $textNavigationContainer = $currentCarousel.parent().parent().find('.flickity-text-navigation');
    var $textNavigation = $currentCarousel.parent().parent().find('.flickity-text-navigation--link');
    if ($textNavigationContainer.length) {
      $currentCarousel.addClass('carousel-has-text-nav');
    }
    $currentCarousel.find('.flickity-prev-next-button').on('click', function (event) {
      event.preventDefault();
      $currentCarousel.flickity('stopPlayer');
      $currentCarousel.find('.carousel__play-pause').addClass('paused');
      $currentCarousel.find('.carousel__play-pause').find('.play-pause').text('Play');
    });
    $currentCarousel.find('.flickity-page-dots-wrapper').prepend($textNavigationContainer);
    $textNavigation.each(function (index) {
      var $index = index;
      var $currentTextNavigationItem = $(this);
      $currentTextNavigationItem.on('click', function () {
        $currentCarousel.flickity('select', $index);
        $($textNavigation).removeClass('active').attr('disabled', false);
        $currentTextNavigationItem.addClass('active').attr('disabled', true);
      });
    });
  });
}
;;"use strict";

function accessibleTables() {
  $siteMain.find('table:not(.calendar__table):not(.form__matrix):not(.data-table)').each(function (index) {
    var $table = $(this);
    var $caption = $(this).find('caption').html();
    var uuid = Math.floor(Math.random() * 100000);

    // Check if we don't have a user added caption
    if ($caption) {
      $table.find('caption').attr('id', uuid);
      $table.wrap('<div class="table-wrapper" role="region" aria-labelledby="' + uuid + '" tabindex="0"></div>');
    } else {
      $table.wrap('<div class="table-wrapper" role="region" tabindex="0"></div>');
    }
  });
};"use strict";

var BrowserDetect = {
  init: function init() {
    this.browser = this.searchString(this.dataBrowser) || "Other";
    this.version = this.searchVersion(navigator.userAgent) || this.searchVersion(navigator.appVersion) || "Unknown";
  },
  searchString: function searchString(data) {
    for (var i = 0; i < data.length; i++) {
      var dataString = data[i].string;
      this.versionSearchString = data[i].subString;
      if (dataString.indexOf(data[i].subString) !== -1) {
        return data[i].identity;
      }
    }
  },
  searchVersion: function searchVersion(dataString) {
    var index = dataString.indexOf(this.versionSearchString);
    if (index === -1) {
      return;
    }
    var rv = dataString.indexOf("rv:");
    if (this.versionSearchString === "Trident" && rv !== -1) {
      return parseFloat(dataString.substring(rv + 3));
    } else {
      return parseFloat(dataString.substring(index + this.versionSearchString.length + 1));
    }
  },
  dataBrowser: [{
    string: navigator.userAgent,
    subString: "Edge",
    identity: "MS Edge"
  }, {
    string: navigator.userAgent,
    subString: "MSIE",
    identity: "Explorer"
  }, {
    string: navigator.userAgent,
    subString: "Trident",
    identity: "Explorer"
  }, {
    string: navigator.userAgent,
    subString: "Firefox",
    identity: "Firefox"
  }, {
    string: navigator.userAgent,
    subString: "Opera",
    identity: "Opera"
  }, {
    string: navigator.userAgent,
    subString: "OPR",
    identity: "Opera"
  }, {
    string: navigator.userAgent,
    subString: "Chrome",
    identity: "Chrome"
  }, {
    string: navigator.userAgent,
    subString: "Safari",
    identity: "Safari"
  }]
};
BrowserDetect.init();
if (BrowserDetect.browser == 'Safari') {
  document.body.classList.add('is-safari');
} else if (BrowserDetect.browser == 'Explorer') {
  document.body.classList.add('is-ie');
};"use strict";

function dateInputPolyfillSiteimproveFixes() {
  if (!$forms.length || !$body.length) return;
  var $polyfillWrapper = $body.find('date-input-polyfill');
  if (!$polyfillWrapper.length) return;
  var $yearSelect = $polyfillWrapper.find('.yearSelect'),
    $yearSelectWrapper = $yearSelect.closest('.yearSelect-wrapper'),
    $monthSelect = $polyfillWrapper.find('.monthSelect'),
    $monthSelectWrapper = $monthSelect.closest('.monthSelect-wrapper');
  if (typeof $yearSelect !== 'undefined') {
    $yearSelect.attr('id', 'date-input-polyfill-year-select');
    $yearSelectWrapper.prepend('<label class="visually-hidden" for="date-input-polyfill-year-select">Select Year</label>');
  }
  if (typeof $monthSelect !== 'undefined') {
    $monthSelect.attr('id', 'date-input-polyfill-month-select');
    $monthSelectWrapper.prepend('<label class="visually-hidden" for="date-input-polyfill-month-select">Select Month</label>');
  }
  $polyfillWrapper.appendTo($(site.header));
}
(function dateInputFormat() {
  if (Modernizr.inputtypes.date) return;
  var dateFormat = 'yyyy-mm-dd',
    $formDateNote = '<span class="form__expected-format"><span class="visually-hidden">Date format: </span><span class="form__valid-format">' + dateFormat + '</span></span>';
  function updateDateFormat() {
    $forms.find('[type="date"]').each(function () {
      var $thisDateField = $(this),
        value = $thisDateField.val(),
        newValue,
        expectedFormatRegEx = /^([0-2][0-9]|(3)[0-1])(\/)(((0)[0-9])|((1)[0-2]))(\/)\d{4}$/,
        isExpectedFormat = expectedFormatRegEx.test(value);
      if (isExpectedFormat && value !== null) {
        var date = value.split("/"),
          day = date[0],
          month = date[1],
          year = date[2];
        newValue = year + '-' + month + '-' + day;
        $thisDateField.val(newValue);
      }
    });
  }
  $forms.find('[type="date"]').each(function () {
    var $formField = $(this),
      $dateFieldID = $formField.attr('id'),
      $formComponent = $formField.closest('.form__component', '.form__control'),
      $formHelp = $formComponent.find('.form__help');

    // Set date format for polyfill to human readable
    $formField.attr({
      'aria-describedby': 'help_text_' + $dateFieldID
    });
    $formField.on('change', function () {
      updateDateFormat();
    });
    if ($formComponent.find('.form__expected-format').length || $formHelp.text().toLowerCase().indexOf(dateFormat) !== -1) {
      return;
    }
    if ($formHelp.length) {
      var $formatInnerWrapper = '<span class="form__expected-format-inner-wrapper">' + $formDateNote + '</span>';
      if ($formHelp.text() === 'dd/mm/yyyy') {
        $formHelp.html($formatInnerWrapper);
      } else {
        $formHelp.append(' ' + $formatInnerWrapper);
      }
      return;
    }
    $formComponent.append('<span class="form__help" id="help_text_' + $dateFieldID + '">' + $formDateNote + '</span>');
  });
  $forms.each(function () {
    $(this).submit(function () {
      updateDateFormat();
    });
  });
})();;'use strict';

(function ($) {
  // On document ready...
  document.addEventListener("DOMContentLoaded", function () {
    setSiteMinHeight();
    initA11yToggle();
    navigation.toggle(menu);

    // Line of javascript for testing to create a console error DO NOT MERGE THIS EVER!
    $('#lemons').html('hello world');
    toggleMobileSwap(menu.navigation, menu.toggle, breakpoints.large);
    accessibleTables();
    if (search.toggle !== undefined) {
      search.toggle.addEventListener('click', function () {
        navigation.searchToggle();
      });
      search.close.addEventListener('click', function () {
        navigation.searchToggle();
      });
    }

    // temporary scroller for matrix table
    $('.form__matrix').each(function () {
      var table = $(this);
      $(this).wrap('<div class="table-wrapper-matrix"></div>').wrap('<div class="scroller"></div>');
      if (table.outerWidth() > table.parent().parent().outerWidth()) {
        table.parent().parent().addClass('has-scroll');
      }
      $(window).on('resize orientationchange', function () {
        if (table.outerWidth() > table.parent().parent().outerWidth()) {
          table.parent().parent().addClass('has-scroll');
        } else {
          table.parent().parent().removeClass('has-scroll');
        }
      });
    });

    //Services widget
    //widgetServices();

    //  Re-focus to the last link in the menu on back-tab
    //  Close menu when esc key is pressed
    // ========================================================
    var $menuClose = $(menu.toggle);
    var $navigationLinks = $navigation.find('a');
    var $navigationLastLink = $navigationLinks.last();
    var $searchToggle = $(search.toggle);
    var $searchClose = $(search.close);
    var $searchNav = $(search.navigation);
    var $searchBtn = $searchNav.find('.form__append-group .button');
    var $searchInput = $searchNav.find('.form__append-group .form__field');
    $body.on('keydown', function (event) {
      if ($menuClose.attr('aria-expanded') == 'true') {
        if (event.keyCode === 9 && $menuClose.is(':focus')) {
          if (event.shiftKey) {
            event.preventDefault();
            $navigationLastLink.focus();
          }
        }
        if (event.keyCode === 27) {
          $menuClose.attr('aria-expanded', 'false');
          $menuClose.focus();
          $body.removeClass('menu-open');
          if (verge.viewportW() >= breakpoints.large) {
            $navigation.attr('aria-hidden', 'false');
          } else {
            $navigation.attr('aria-hidden', 'true');
          }
          setTimeout(function () {
            $navigation.removeClass('is-open');
          }, 200);
        }
        if (event.keyCode === 9 && $navigationLastLink.is(':focus') && !event.shiftKey && $navigation.hasClass('is-open')) {
          event.preventDefault();
          $menuClose.focus();
        }
      }
      if ($searchToggle.attr('aria-expanded') == 'true') {
        if (event.keyCode === 27) {
          $searchNav.attr('aria-hidden', 'true').removeClass('is-open');
          $searchToggle.attr('aria-expanded', 'false');
          $searchToggle.focus();
          if (verge.viewportW() >= breakpoints.large) {
            $navigation.attr('aria-hidden', 'false');
          } else {
            $navigation.attr('aria-hidden', 'true');
          }
        }
      }

      //Make sure we keep focus if user clicks on background
      if ($(document.activeElement).hasClass('search-is-open')) {
        if (event.keyCode === 9 && event.shiftKey) {
          $searchInput.focus();
        }
      }
    });
    $searchBtn.on('keydown', function (event) {
      if (event.keyCode !== 9 || event.shiftKey || !$searchToggle.length) return;
      event.preventDefault();
      $searchClose.focus();
    });
    $searchClose.on('keydown', function (event) {
      if (event.keyCode !== 9 || !$searchToggle.length) return;
      event.preventDefault();
      if (!event.shiftKey) {
        $searchInput.focus();
      } else {
        $searchBtn.focus();
      }
    });
    $searchToggle.on('click', function (event) {
      event.preventDefault();
      setTimeout(function () {
        $searchClose.focus();
      }, 5);
      setTimeout(function () {
        $searchNav.addClass('is-open');
      }, 200);
    });
    $searchClose.on('click', function (event) {
      $searchNav.removeClass('is-open');
      $searchToggle.focus();
    });

    //IE Skip Link Fix
    $('.is-ie .skip-links .list__link').click(function (e) {
      $('#content').attr('tabindex', '-1');
    });

    //Account Forms Load More Focus
    var $moreSubmittedButton = $('#more-submitted');
    function focusOnNewAccountItem() {
      var $previousItemsTotal = $('#submitted-list').attr('data-displayed');
      setTimeout(function () {
        var $firstNewItem = $('#submitted-list li:nth-child(' + (parseInt($previousItemsTotal) + 1) + ')');
        $firstNewItem.find('a').focus();
      }, 800);
    }
    $moreSubmittedButton.on('keydown', function (event) {
      if (event.keyCode === 32 || event.keyCode === 13) {
        focusOnNewAccountItem();
      }
    });
    $moreSubmittedButton.click(function () {
      focusOnNewAccountItem();
    });
    // Fix IE Double focus on image upload
    var $eventSubmitImage = $('.is-ie.event-submit-form #image');
    $eventSubmitImage.on('keydown', function (e) {
      if (e.keyCode == 9) {
        if (e.shiftKey) {
          // Focus on Description
          e.preventDefault();
          $('#description').focus();
        } else {
          // Focus on Submit
          e.preventDefault();
          $('.form__footer button[type="submit"]').focus();
        }
      }
      if (e.keyCode == 13) {
        e.preventDefault();
        $eventSubmitImage.click();
      }
    });
  });

  //Make sure advert widget boxes are the same size
  function resizeAdvertWidget() {
    $('.widget-customer-advert').each(function () {
      var $currentAdvertWidget = $(this);
      var $currentAdvertWidgetContent = $currentAdvertWidget.find('.catalogue-advert__content');
      if ($(window).width() > breakpoints.mobile) {
        $currentAdvertWidgetContent.height('auto');
        $currentAdvertWidgetContent.css('min-height', 'auto');
        var maxHeight = 0;
        $currentAdvertWidgetContent.each(function () {
          if ($(this).height() > maxHeight) {
            maxHeight = $(this).outerHeight();
          }
        });
        $currentAdvertWidgetContent.height(maxHeight + 'px');
        $currentAdvertWidgetContent.css('min-height', $currentAdvertWidgetContent.outerHeight());
        $currentAdvertWidgetContent.height('auto');
      } else {
        $currentAdvertWidgetContent.height('auto');
        $currentAdvertWidgetContent.css('min-height', 'auto');
      }
    });
  }

  // On window load...
  window.addEventListener('load', function () {
    carouselInit('.js-carousel');
    skipMaps();
    //widgetServicesResize();
    resizeAdvertWidget();
    dateInputPolyfillSiteimproveFixes();
  });

  // On window resize...
  window.addEventListener('resize', function () {
    if (verge.viewportW() == viewports.width) return;
    viewports.height = verge.viewportH();
    viewports.width = verge.viewportW();
    resizeAdvertWidget();
    setSiteMinHeight();
    toggleMobileSwap(menu.navigation, menu.toggle, breakpoints.large, true);
    if (viewports.width >= breakpoints.large) {
      body.classList.remove('menu-open');
      $navigation.removeClass('is-open');
    }
  });

  /**
   * On orientation change
   */
  window.addEventListener('orientationchange', function () {
    resizeAdvertWidget();
  });
})(jQuery);
//# sourceMappingURL=data:application/json;charset=utf8;base64,eyJ2ZXJzaW9uIjozLCJzb3VyY2VzIjpbImpxdWVyeS5tYXRjaEhlaWdodC5qcyIsIm1hdGNoTWVkaWEuanMiLCJmbGlja2l0eS5wa2dkLmpzIiwidmVyZ2UuanMiLCJwaWN0dXJlZmlsbC5taW4uanMiLCJnbG9iYWxzLmpzIiwiZGVib3VuY2UuanMiLCJoZWxwZXJzLmpzIiwiYTExeS10b2dnbGUtd2l0aC1jYWxsYmFjay5qcyIsImExMXktdG9nZ2xlLWNvbm5lY3RlZC5qcyIsImZpbGUtdXBsb2FkLmpzIiwidG9nZ2xlLW1vYmlsZS1zd2FwLmpzIiwibmF2aWdhdGlvbi5qcyIsImVtYmVkZGVkLW1hcHMuanMiLCJjYXJvdXNlbC1pbml0LmpzIiwiYWNjZXNzaWJsZS10YWJsZXMuanMiLCJicm93c2VyLWRldGVjdGlvbi5qcyIsImRhdGUtZmllbGQtZm9ybWF0LWhlbHBlci5qcyIsIm1haW4uanMiXSwibmFtZXMiOltdLCJtYXBwaW5ncyI6IkFBQUE7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0EsSUMxWEE7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQSxNQzNDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBLElDMzRIQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBLElDN0pBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0EscUJDamJBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0Esc0NDaEhBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0EsRUNuQkE7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBLE1DL0lBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0EsTUM3R0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0EsTUNqQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBLE1DekNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0EsRUMzQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBLEtDeEdBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0EsRUNyQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0EsRUM5TkE7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQSxFQ2hCQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBLEVDbkVBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0EsTUN6RUE7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0EiLCJmaWxlIjoib3JiaXQuanMiLCJzb3VyY2VzQ29udGVudCI6WyJcInVzZSBzdHJpY3RcIjtcblxuZnVuY3Rpb24gX3R5cGVvZihvKSB7IFwiQGJhYmVsL2hlbHBlcnMgLSB0eXBlb2ZcIjsgcmV0dXJuIF90eXBlb2YgPSBcImZ1bmN0aW9uXCIgPT0gdHlwZW9mIFN5bWJvbCAmJiBcInN5bWJvbFwiID09IHR5cGVvZiBTeW1ib2wuaXRlcmF0b3IgPyBmdW5jdGlvbiAobykgeyByZXR1cm4gdHlwZW9mIG87IH0gOiBmdW5jdGlvbiAobykgeyByZXR1cm4gbyAmJiBcImZ1bmN0aW9uXCIgPT0gdHlwZW9mIFN5bWJvbCAmJiBvLmNvbnN0cnVjdG9yID09PSBTeW1ib2wgJiYgbyAhPT0gU3ltYm9sLnByb3RvdHlwZSA/IFwic3ltYm9sXCIgOiB0eXBlb2YgbzsgfSwgX3R5cGVvZihvKTsgfVxuLyoqXG4qIGpxdWVyeS1tYXRjaC1oZWlnaHQgMC43LjIgYnkgQGxpYWJydVxuKiBodHRwOi8vYnJtLmlvL2pxdWVyeS1tYXRjaC1oZWlnaHQvXG4qIExpY2Vuc2U6IE1JVFxuKi9cblxuO1xuKGZ1bmN0aW9uIChmYWN0b3J5KSB7XG4gIC8vIGVzbGludC1kaXNhYmxlLWxpbmUgbm8tZXh0cmEtc2VtaVxuICAndXNlIHN0cmljdCc7XG5cbiAgaWYgKHR5cGVvZiBkZWZpbmUgPT09ICdmdW5jdGlvbicgJiYgZGVmaW5lLmFtZCkge1xuICAgIC8vIEFNRFxuICAgIGRlZmluZShbJ2pxdWVyeSddLCBmYWN0b3J5KTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgbW9kdWxlICE9PSAndW5kZWZpbmVkJyAmJiBtb2R1bGUuZXhwb3J0cykge1xuICAgIC8vIENvbW1vbkpTXG4gICAgbW9kdWxlLmV4cG9ydHMgPSBmYWN0b3J5KHJlcXVpcmUoJ2pxdWVyeScpKTtcbiAgfSBlbHNlIHtcbiAgICAvLyBHbG9iYWxcbiAgICBmYWN0b3J5KGpRdWVyeSk7XG4gIH1cbn0pKGZ1bmN0aW9uICgkKSB7XG4gIC8qXG4gICogIGludGVybmFsXG4gICovXG5cbiAgdmFyIF9wcmV2aW91c1Jlc2l6ZVdpZHRoID0gLTEsXG4gICAgX3VwZGF0ZVRpbWVvdXQgPSAtMTtcblxuICAvKlxuICAqICBfcGFyc2VcbiAgKiAgdmFsdWUgcGFyc2UgdXRpbGl0eSBmdW5jdGlvblxuICAqL1xuXG4gIHZhciBfcGFyc2UgPSBmdW5jdGlvbiBfcGFyc2UodmFsdWUpIHtcbiAgICAvLyBwYXJzZSB2YWx1ZSBhbmQgY29udmVydCBOYU4gdG8gMFxuICAgIHJldHVybiBwYXJzZUZsb2F0KHZhbHVlKSB8fCAwO1xuICB9O1xuXG4gIC8qXG4gICogIF9yb3dzXG4gICogIHV0aWxpdHkgZnVuY3Rpb24gcmV0dXJucyBhcnJheSBvZiBqUXVlcnkgc2VsZWN0aW9ucyByZXByZXNlbnRpbmcgZWFjaCByb3dcbiAgKiAgKGFzIGRpc3BsYXllZCBhZnRlciBmbG9hdCB3cmFwcGluZyBhcHBsaWVkIGJ5IGJyb3dzZXIpXG4gICovXG5cbiAgdmFyIF9yb3dzID0gZnVuY3Rpb24gX3Jvd3MoZWxlbWVudHMpIHtcbiAgICB2YXIgdG9sZXJhbmNlID0gMSxcbiAgICAgICRlbGVtZW50cyA9ICQoZWxlbWVudHMpLFxuICAgICAgbGFzdFRvcCA9IG51bGwsXG4gICAgICByb3dzID0gW107XG5cbiAgICAvLyBncm91cCBlbGVtZW50cyBieSB0aGVpciB0b3AgcG9zaXRpb25cbiAgICAkZWxlbWVudHMuZWFjaChmdW5jdGlvbiAoKSB7XG4gICAgICB2YXIgJHRoYXQgPSAkKHRoaXMpLFxuICAgICAgICB0b3AgPSAkdGhhdC5vZmZzZXQoKS50b3AgLSBfcGFyc2UoJHRoYXQuY3NzKCdtYXJnaW4tdG9wJykpLFxuICAgICAgICBsYXN0Um93ID0gcm93cy5sZW5ndGggPiAwID8gcm93c1tyb3dzLmxlbmd0aCAtIDFdIDogbnVsbDtcbiAgICAgIGlmIChsYXN0Um93ID09PSBudWxsKSB7XG4gICAgICAgIC8vIGZpcnN0IGl0ZW0gb24gdGhlIHJvdywgc28ganVzdCBwdXNoIGl0XG4gICAgICAgIHJvd3MucHVzaCgkdGhhdCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICAvLyBpZiB0aGUgcm93IHRvcCBpcyB0aGUgc2FtZSwgYWRkIHRvIHRoZSByb3cgZ3JvdXBcbiAgICAgICAgaWYgKE1hdGguZmxvb3IoTWF0aC5hYnMobGFzdFRvcCAtIHRvcCkpIDw9IHRvbGVyYW5jZSkge1xuICAgICAgICAgIHJvd3Nbcm93cy5sZW5ndGggLSAxXSA9IGxhc3RSb3cuYWRkKCR0aGF0KTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAvLyBvdGhlcndpc2Ugc3RhcnQgYSBuZXcgcm93IGdyb3VwXG4gICAgICAgICAgcm93cy5wdXNoKCR0aGF0KTtcbiAgICAgICAgfVxuICAgICAgfVxuXG4gICAgICAvLyBrZWVwIHRyYWNrIG9mIHRoZSBsYXN0IHJvdyB0b3BcbiAgICAgIGxhc3RUb3AgPSB0b3A7XG4gICAgfSk7XG4gICAgcmV0dXJuIHJvd3M7XG4gIH07XG5cbiAgLypcbiAgKiAgX3BhcnNlT3B0aW9uc1xuICAqICBoYW5kbGUgcGx1Z2luIG9wdGlvbnNcbiAgKi9cblxuICB2YXIgX3BhcnNlT3B0aW9ucyA9IGZ1bmN0aW9uIF9wYXJzZU9wdGlvbnMob3B0aW9ucykge1xuICAgIHZhciBvcHRzID0ge1xuICAgICAgYnlSb3c6IHRydWUsXG4gICAgICBwcm9wZXJ0eTogJ2hlaWdodCcsXG4gICAgICB0YXJnZXQ6IG51bGwsXG4gICAgICByZW1vdmU6IGZhbHNlXG4gICAgfTtcbiAgICBpZiAoX3R5cGVvZihvcHRpb25zKSA9PT0gJ29iamVjdCcpIHtcbiAgICAgIHJldHVybiAkLmV4dGVuZChvcHRzLCBvcHRpb25zKTtcbiAgICB9XG4gICAgaWYgKHR5cGVvZiBvcHRpb25zID09PSAnYm9vbGVhbicpIHtcbiAgICAgIG9wdHMuYnlSb3cgPSBvcHRpb25zO1xuICAgIH0gZWxzZSBpZiAob3B0aW9ucyA9PT0gJ3JlbW92ZScpIHtcbiAgICAgIG9wdHMucmVtb3ZlID0gdHJ1ZTtcbiAgICB9XG4gICAgcmV0dXJuIG9wdHM7XG4gIH07XG5cbiAgLypcbiAgKiAgbWF0Y2hIZWlnaHRcbiAgKiAgcGx1Z2luIGRlZmluaXRpb25cbiAgKi9cblxuICB2YXIgbWF0Y2hIZWlnaHQgPSAkLmZuLm1hdGNoSGVpZ2h0ID0gZnVuY3Rpb24gKG9wdGlvbnMpIHtcbiAgICB2YXIgb3B0cyA9IF9wYXJzZU9wdGlvbnMob3B0aW9ucyk7XG5cbiAgICAvLyBoYW5kbGUgcmVtb3ZlXG4gICAgaWYgKG9wdHMucmVtb3ZlKSB7XG4gICAgICB2YXIgdGhhdCA9IHRoaXM7XG5cbiAgICAgIC8vIHJlbW92ZSBmaXhlZCBoZWlnaHQgZnJvbSBhbGwgc2VsZWN0ZWQgZWxlbWVudHNcbiAgICAgIHRoaXMuY3NzKG9wdHMucHJvcGVydHksICcnKTtcblxuICAgICAgLy8gcmVtb3ZlIHNlbGVjdGVkIGVsZW1lbnRzIGZyb20gYWxsIGdyb3Vwc1xuICAgICAgJC5lYWNoKG1hdGNoSGVpZ2h0Ll9ncm91cHMsIGZ1bmN0aW9uIChrZXksIGdyb3VwKSB7XG4gICAgICAgIGdyb3VwLmVsZW1lbnRzID0gZ3JvdXAuZWxlbWVudHMubm90KHRoYXQpO1xuICAgICAgfSk7XG5cbiAgICAgIC8vIFRPRE86IGNsZWFudXAgZW1wdHkgZ3JvdXBzXG5cbiAgICAgIHJldHVybiB0aGlzO1xuICAgIH1cbiAgICBpZiAodGhpcy5sZW5ndGggPD0gMSAmJiAhb3B0cy50YXJnZXQpIHtcbiAgICAgIHJldHVybiB0aGlzO1xuICAgIH1cblxuICAgIC8vIGtlZXAgdHJhY2sgb2YgdGhpcyBncm91cCBzbyB3ZSBjYW4gcmUtYXBwbHkgbGF0ZXIgb24gbG9hZCBhbmQgcmVzaXplIGV2ZW50c1xuICAgIG1hdGNoSGVpZ2h0Ll9ncm91cHMucHVzaCh7XG4gICAgICBlbGVtZW50czogdGhpcyxcbiAgICAgIG9wdGlvbnM6IG9wdHNcbiAgICB9KTtcblxuICAgIC8vIG1hdGNoIGVhY2ggZWxlbWVudCdzIGhlaWdodCB0byB0aGUgdGFsbGVzdCBlbGVtZW50IGluIHRoZSBzZWxlY3Rpb25cbiAgICBtYXRjaEhlaWdodC5fYXBwbHkodGhpcywgb3B0cyk7XG4gICAgcmV0dXJuIHRoaXM7XG4gIH07XG5cbiAgLypcbiAgKiAgcGx1Z2luIGdsb2JhbCBvcHRpb25zXG4gICovXG5cbiAgbWF0Y2hIZWlnaHQudmVyc2lvbiA9ICcwLjcuMic7XG4gIG1hdGNoSGVpZ2h0Ll9ncm91cHMgPSBbXTtcbiAgbWF0Y2hIZWlnaHQuX3Rocm90dGxlID0gODA7XG4gIG1hdGNoSGVpZ2h0Ll9tYWludGFpblNjcm9sbCA9IGZhbHNlO1xuICBtYXRjaEhlaWdodC5fYmVmb3JlVXBkYXRlID0gbnVsbDtcbiAgbWF0Y2hIZWlnaHQuX2FmdGVyVXBkYXRlID0gbnVsbDtcbiAgbWF0Y2hIZWlnaHQuX3Jvd3MgPSBfcm93cztcbiAgbWF0Y2hIZWlnaHQuX3BhcnNlID0gX3BhcnNlO1xuICBtYXRjaEhlaWdodC5fcGFyc2VPcHRpb25zID0gX3BhcnNlT3B0aW9ucztcblxuICAvKlxuICAqICBtYXRjaEhlaWdodC5fYXBwbHlcbiAgKiAgYXBwbHkgbWF0Y2hIZWlnaHQgdG8gZ2l2ZW4gZWxlbWVudHNcbiAgKi9cblxuICBtYXRjaEhlaWdodC5fYXBwbHkgPSBmdW5jdGlvbiAoZWxlbWVudHMsIG9wdGlvbnMpIHtcbiAgICB2YXIgb3B0cyA9IF9wYXJzZU9wdGlvbnMob3B0aW9ucyksXG4gICAgICAkZWxlbWVudHMgPSAkKGVsZW1lbnRzKSxcbiAgICAgIHJvd3MgPSBbJGVsZW1lbnRzXTtcblxuICAgIC8vIHRha2Ugbm90ZSBvZiBzY3JvbGwgcG9zaXRpb25cbiAgICB2YXIgc2Nyb2xsVG9wID0gJCh3aW5kb3cpLnNjcm9sbFRvcCgpLFxuICAgICAgaHRtbEhlaWdodCA9ICQoJ2h0bWwnKS5vdXRlckhlaWdodCh0cnVlKTtcblxuICAgIC8vIGdldCBoaWRkZW4gcGFyZW50c1xuICAgIHZhciAkaGlkZGVuUGFyZW50cyA9ICRlbGVtZW50cy5wYXJlbnRzKCkuZmlsdGVyKCc6aGlkZGVuJyk7XG5cbiAgICAvLyBjYWNoZSB0aGUgb3JpZ2luYWwgaW5saW5lIHN0eWxlXG4gICAgJGhpZGRlblBhcmVudHMuZWFjaChmdW5jdGlvbiAoKSB7XG4gICAgICB2YXIgJHRoYXQgPSAkKHRoaXMpO1xuICAgICAgJHRoYXQuZGF0YSgnc3R5bGUtY2FjaGUnLCAkdGhhdC5hdHRyKCdzdHlsZScpKTtcbiAgICB9KTtcblxuICAgIC8vIHRlbXBvcmFyaWx5IG11c3QgZm9yY2UgaGlkZGVuIHBhcmVudHMgdmlzaWJsZVxuICAgICRoaWRkZW5QYXJlbnRzLmNzcygnZGlzcGxheScsICdibG9jaycpO1xuXG4gICAgLy8gZ2V0IHJvd3MgaWYgdXNpbmcgYnlSb3csIG90aGVyd2lzZSBhc3N1bWUgb25lIHJvd1xuICAgIGlmIChvcHRzLmJ5Um93ICYmICFvcHRzLnRhcmdldCkge1xuICAgICAgLy8gbXVzdCBmaXJzdCBmb3JjZSBhbiBhcmJpdHJhcnkgZXF1YWwgaGVpZ2h0IHNvIGZsb2F0aW5nIGVsZW1lbnRzIGJyZWFrIGV2ZW5seVxuICAgICAgJGVsZW1lbnRzLmVhY2goZnVuY3Rpb24gKCkge1xuICAgICAgICB2YXIgJHRoYXQgPSAkKHRoaXMpLFxuICAgICAgICAgIGRpc3BsYXkgPSAkdGhhdC5jc3MoJ2Rpc3BsYXknKTtcblxuICAgICAgICAvLyB0ZW1wb3JhcmlseSBmb3JjZSBhIHVzYWJsZSBkaXNwbGF5IHZhbHVlXG4gICAgICAgIGlmIChkaXNwbGF5ICE9PSAnaW5saW5lLWJsb2NrJyAmJiBkaXNwbGF5ICE9PSAnZmxleCcgJiYgZGlzcGxheSAhPT0gJ2lubGluZS1mbGV4Jykge1xuICAgICAgICAgIGRpc3BsYXkgPSAnYmxvY2snO1xuICAgICAgICB9XG5cbiAgICAgICAgLy8gY2FjaGUgdGhlIG9yaWdpbmFsIGlubGluZSBzdHlsZVxuICAgICAgICAkdGhhdC5kYXRhKCdzdHlsZS1jYWNoZScsICR0aGF0LmF0dHIoJ3N0eWxlJykpO1xuICAgICAgICAkdGhhdC5jc3Moe1xuICAgICAgICAgICdkaXNwbGF5JzogZGlzcGxheSxcbiAgICAgICAgICAncGFkZGluZy10b3AnOiAnMCcsXG4gICAgICAgICAgJ3BhZGRpbmctYm90dG9tJzogJzAnLFxuICAgICAgICAgICdtYXJnaW4tdG9wJzogJzAnLFxuICAgICAgICAgICdtYXJnaW4tYm90dG9tJzogJzAnLFxuICAgICAgICAgICdib3JkZXItdG9wLXdpZHRoJzogJzAnLFxuICAgICAgICAgICdib3JkZXItYm90dG9tLXdpZHRoJzogJzAnLFxuICAgICAgICAgICdoZWlnaHQnOiAnMTAwcHgnLFxuICAgICAgICAgICdvdmVyZmxvdyc6ICdoaWRkZW4nXG4gICAgICAgIH0pO1xuICAgICAgfSk7XG5cbiAgICAgIC8vIGdldCB0aGUgYXJyYXkgb2Ygcm93cyAoYmFzZWQgb24gZWxlbWVudCB0b3AgcG9zaXRpb24pXG4gICAgICByb3dzID0gX3Jvd3MoJGVsZW1lbnRzKTtcblxuICAgICAgLy8gcmV2ZXJ0IG9yaWdpbmFsIGlubGluZSBzdHlsZXNcbiAgICAgICRlbGVtZW50cy5lYWNoKGZ1bmN0aW9uICgpIHtcbiAgICAgICAgdmFyICR0aGF0ID0gJCh0aGlzKTtcbiAgICAgICAgJHRoYXQuYXR0cignc3R5bGUnLCAkdGhhdC5kYXRhKCdzdHlsZS1jYWNoZScpIHx8ICcnKTtcbiAgICAgIH0pO1xuICAgIH1cbiAgICAkLmVhY2gocm93cywgZnVuY3Rpb24gKGtleSwgcm93KSB7XG4gICAgICB2YXIgJHJvdyA9ICQocm93KSxcbiAgICAgICAgdGFyZ2V0SGVpZ2h0ID0gMDtcbiAgICAgIGlmICghb3B0cy50YXJnZXQpIHtcbiAgICAgICAgLy8gc2tpcCBhcHBseSB0byByb3dzIHdpdGggb25seSBvbmUgaXRlbVxuICAgICAgICBpZiAob3B0cy5ieVJvdyAmJiAkcm93Lmxlbmd0aCA8PSAxKSB7XG4gICAgICAgICAgJHJvdy5jc3Mob3B0cy5wcm9wZXJ0eSwgJycpO1xuICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuXG4gICAgICAgIC8vIGl0ZXJhdGUgdGhlIHJvdyBhbmQgZmluZCB0aGUgbWF4IGhlaWdodFxuICAgICAgICAkcm93LmVhY2goZnVuY3Rpb24gKCkge1xuICAgICAgICAgIHZhciAkdGhhdCA9ICQodGhpcyksXG4gICAgICAgICAgICBzdHlsZSA9ICR0aGF0LmF0dHIoJ3N0eWxlJyksXG4gICAgICAgICAgICBkaXNwbGF5ID0gJHRoYXQuY3NzKCdkaXNwbGF5Jyk7XG5cbiAgICAgICAgICAvLyB0ZW1wb3JhcmlseSBmb3JjZSBhIHVzYWJsZSBkaXNwbGF5IHZhbHVlXG4gICAgICAgICAgaWYgKGRpc3BsYXkgIT09ICdpbmxpbmUtYmxvY2snICYmIGRpc3BsYXkgIT09ICdmbGV4JyAmJiBkaXNwbGF5ICE9PSAnaW5saW5lLWZsZXgnKSB7XG4gICAgICAgICAgICBkaXNwbGF5ID0gJ2Jsb2NrJztcbiAgICAgICAgICB9XG5cbiAgICAgICAgICAvLyBlbnN1cmUgd2UgZ2V0IHRoZSBjb3JyZWN0IGFjdHVhbCBoZWlnaHQgKGFuZCBub3QgYSBwcmV2aW91c2x5IHNldCBoZWlnaHQgdmFsdWUpXG4gICAgICAgICAgdmFyIGNzcyA9IHtcbiAgICAgICAgICAgICdkaXNwbGF5JzogZGlzcGxheVxuICAgICAgICAgIH07XG4gICAgICAgICAgY3NzW29wdHMucHJvcGVydHldID0gJyc7XG4gICAgICAgICAgJHRoYXQuY3NzKGNzcyk7XG5cbiAgICAgICAgICAvLyBmaW5kIHRoZSBtYXggaGVpZ2h0IChpbmNsdWRpbmcgcGFkZGluZywgYnV0IG5vdCBtYXJnaW4pXG4gICAgICAgICAgaWYgKCR0aGF0Lm91dGVySGVpZ2h0KGZhbHNlKSA+IHRhcmdldEhlaWdodCkge1xuICAgICAgICAgICAgdGFyZ2V0SGVpZ2h0ID0gJHRoYXQub3V0ZXJIZWlnaHQoZmFsc2UpO1xuICAgICAgICAgIH1cblxuICAgICAgICAgIC8vIHJldmVydCBzdHlsZXNcbiAgICAgICAgICBpZiAoc3R5bGUpIHtcbiAgICAgICAgICAgICR0aGF0LmF0dHIoJ3N0eWxlJywgc3R5bGUpO1xuICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAkdGhhdC5jc3MoJ2Rpc3BsYXknLCAnJyk7XG4gICAgICAgICAgfVxuICAgICAgICB9KTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIC8vIGlmIHRhcmdldCBzZXQsIHVzZSB0aGUgaGVpZ2h0IG9mIHRoZSB0YXJnZXQgZWxlbWVudFxuICAgICAgICB0YXJnZXRIZWlnaHQgPSBvcHRzLnRhcmdldC5vdXRlckhlaWdodChmYWxzZSk7XG4gICAgICB9XG5cbiAgICAgIC8vIGl0ZXJhdGUgdGhlIHJvdyBhbmQgYXBwbHkgdGhlIGhlaWdodCB0byBhbGwgZWxlbWVudHNcbiAgICAgICRyb3cuZWFjaChmdW5jdGlvbiAoKSB7XG4gICAgICAgIHZhciAkdGhhdCA9ICQodGhpcyksXG4gICAgICAgICAgdmVydGljYWxQYWRkaW5nID0gMDtcblxuICAgICAgICAvLyBkb24ndCBhcHBseSB0byBhIHRhcmdldFxuICAgICAgICBpZiAob3B0cy50YXJnZXQgJiYgJHRoYXQuaXMob3B0cy50YXJnZXQpKSB7XG4gICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG5cbiAgICAgICAgLy8gaGFuZGxlIHBhZGRpbmcgYW5kIGJvcmRlciBjb3JyZWN0bHkgKHJlcXVpcmVkIHdoZW4gbm90IHVzaW5nIGJvcmRlci1ib3gpXG4gICAgICAgIGlmICgkdGhhdC5jc3MoJ2JveC1zaXppbmcnKSAhPT0gJ2JvcmRlci1ib3gnKSB7XG4gICAgICAgICAgdmVydGljYWxQYWRkaW5nICs9IF9wYXJzZSgkdGhhdC5jc3MoJ2JvcmRlci10b3Atd2lkdGgnKSkgKyBfcGFyc2UoJHRoYXQuY3NzKCdib3JkZXItYm90dG9tLXdpZHRoJykpO1xuICAgICAgICAgIHZlcnRpY2FsUGFkZGluZyArPSBfcGFyc2UoJHRoYXQuY3NzKCdwYWRkaW5nLXRvcCcpKSArIF9wYXJzZSgkdGhhdC5jc3MoJ3BhZGRpbmctYm90dG9tJykpO1xuICAgICAgICB9XG5cbiAgICAgICAgLy8gc2V0IHRoZSBoZWlnaHQgKGFjY291bnRpbmcgZm9yIHBhZGRpbmcgYW5kIGJvcmRlcilcbiAgICAgICAgJHRoYXQuY3NzKG9wdHMucHJvcGVydHksIHRhcmdldEhlaWdodCAtIHZlcnRpY2FsUGFkZGluZyArICdweCcpO1xuICAgICAgfSk7XG4gICAgfSk7XG5cbiAgICAvLyByZXZlcnQgaGlkZGVuIHBhcmVudHNcbiAgICAkaGlkZGVuUGFyZW50cy5lYWNoKGZ1bmN0aW9uICgpIHtcbiAgICAgIHZhciAkdGhhdCA9ICQodGhpcyk7XG4gICAgICAkdGhhdC5hdHRyKCdzdHlsZScsICR0aGF0LmRhdGEoJ3N0eWxlLWNhY2hlJykgfHwgbnVsbCk7XG4gICAgfSk7XG5cbiAgICAvLyByZXN0b3JlIHNjcm9sbCBwb3NpdGlvbiBpZiBlbmFibGVkXG4gICAgaWYgKG1hdGNoSGVpZ2h0Ll9tYWludGFpblNjcm9sbCkge1xuICAgICAgJCh3aW5kb3cpLnNjcm9sbFRvcChzY3JvbGxUb3AgLyBodG1sSGVpZ2h0ICogJCgnaHRtbCcpLm91dGVySGVpZ2h0KHRydWUpKTtcbiAgICB9XG4gICAgcmV0dXJuIHRoaXM7XG4gIH07XG5cbiAgLypcbiAgKiAgbWF0Y2hIZWlnaHQuX2FwcGx5RGF0YUFwaVxuICAqICBhcHBsaWVzIG1hdGNoSGVpZ2h0IHRvIGFsbCBlbGVtZW50cyB3aXRoIGEgZGF0YS1tYXRjaC1oZWlnaHQgYXR0cmlidXRlXG4gICovXG5cbiAgbWF0Y2hIZWlnaHQuX2FwcGx5RGF0YUFwaSA9IGZ1bmN0aW9uICgpIHtcbiAgICB2YXIgZ3JvdXBzID0ge307XG5cbiAgICAvLyBnZW5lcmF0ZSBncm91cHMgYnkgdGhlaXIgZ3JvdXBJZCBzZXQgYnkgZWxlbWVudHMgdXNpbmcgZGF0YS1tYXRjaC1oZWlnaHRcbiAgICAkKCdbZGF0YS1tYXRjaC1oZWlnaHRdLCBbZGF0YS1taF0nKS5lYWNoKGZ1bmN0aW9uICgpIHtcbiAgICAgIHZhciAkdGhpcyA9ICQodGhpcyksXG4gICAgICAgIGdyb3VwSWQgPSAkdGhpcy5hdHRyKCdkYXRhLW1oJykgfHwgJHRoaXMuYXR0cignZGF0YS1tYXRjaC1oZWlnaHQnKTtcbiAgICAgIGlmIChncm91cElkIGluIGdyb3Vwcykge1xuICAgICAgICBncm91cHNbZ3JvdXBJZF0gPSBncm91cHNbZ3JvdXBJZF0uYWRkKCR0aGlzKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGdyb3Vwc1tncm91cElkXSA9ICR0aGlzO1xuICAgICAgfVxuICAgIH0pO1xuXG4gICAgLy8gYXBwbHkgbWF0Y2hIZWlnaHQgdG8gZWFjaCBncm91cFxuICAgICQuZWFjaChncm91cHMsIGZ1bmN0aW9uICgpIHtcbiAgICAgIHRoaXMubWF0Y2hIZWlnaHQodHJ1ZSk7XG4gICAgfSk7XG4gIH07XG5cbiAgLypcbiAgKiAgbWF0Y2hIZWlnaHQuX3VwZGF0ZVxuICAqICB1cGRhdGVzIG1hdGNoSGVpZ2h0IG9uIGFsbCBjdXJyZW50IGdyb3VwcyB3aXRoIHRoZWlyIGNvcnJlY3Qgb3B0aW9uc1xuICAqL1xuXG4gIHZhciBfdXBkYXRlID0gZnVuY3Rpb24gX3VwZGF0ZShldmVudCkge1xuICAgIGlmIChtYXRjaEhlaWdodC5fYmVmb3JlVXBkYXRlKSB7XG4gICAgICBtYXRjaEhlaWdodC5fYmVmb3JlVXBkYXRlKGV2ZW50LCBtYXRjaEhlaWdodC5fZ3JvdXBzKTtcbiAgICB9XG4gICAgJC5lYWNoKG1hdGNoSGVpZ2h0Ll9ncm91cHMsIGZ1bmN0aW9uICgpIHtcbiAgICAgIG1hdGNoSGVpZ2h0Ll9hcHBseSh0aGlzLmVsZW1lbnRzLCB0aGlzLm9wdGlvbnMpO1xuICAgIH0pO1xuICAgIGlmIChtYXRjaEhlaWdodC5fYWZ0ZXJVcGRhdGUpIHtcbiAgICAgIG1hdGNoSGVpZ2h0Ll9hZnRlclVwZGF0ZShldmVudCwgbWF0Y2hIZWlnaHQuX2dyb3Vwcyk7XG4gICAgfVxuICB9O1xuICBtYXRjaEhlaWdodC5fdXBkYXRlID0gZnVuY3Rpb24gKHRocm90dGxlLCBldmVudCkge1xuICAgIC8vIHByZXZlbnQgdXBkYXRlIGlmIGZpcmVkIGZyb20gYSByZXNpemUgZXZlbnRcbiAgICAvLyB3aGVyZSB0aGUgdmlld3BvcnQgd2lkdGggaGFzbid0IGFjdHVhbGx5IGNoYW5nZWRcbiAgICAvLyBmaXhlcyBhbiBldmVudCBsb29waW5nIGJ1ZyBpbiBJRThcbiAgICBpZiAoZXZlbnQgJiYgZXZlbnQudHlwZSA9PT0gJ3Jlc2l6ZScpIHtcbiAgICAgIHZhciB3aW5kb3dXaWR0aCA9ICQod2luZG93KS53aWR0aCgpO1xuICAgICAgaWYgKHdpbmRvd1dpZHRoID09PSBfcHJldmlvdXNSZXNpemVXaWR0aCkge1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBfcHJldmlvdXNSZXNpemVXaWR0aCA9IHdpbmRvd1dpZHRoO1xuICAgIH1cblxuICAgIC8vIHRocm90dGxlIHVwZGF0ZXNcbiAgICBpZiAoIXRocm90dGxlKSB7XG4gICAgICBfdXBkYXRlKGV2ZW50KTtcbiAgICB9IGVsc2UgaWYgKF91cGRhdGVUaW1lb3V0ID09PSAtMSkge1xuICAgICAgX3VwZGF0ZVRpbWVvdXQgPSBzZXRUaW1lb3V0KGZ1bmN0aW9uICgpIHtcbiAgICAgICAgX3VwZGF0ZShldmVudCk7XG4gICAgICAgIF91cGRhdGVUaW1lb3V0ID0gLTE7XG4gICAgICB9LCBtYXRjaEhlaWdodC5fdGhyb3R0bGUpO1xuICAgIH1cbiAgfTtcblxuICAvKlxuICAqICBiaW5kIGV2ZW50c1xuICAqL1xuXG4gIC8vIGFwcGx5IG9uIERPTSByZWFkeSBldmVudFxuICAkKG1hdGNoSGVpZ2h0Ll9hcHBseURhdGFBcGkpO1xuXG4gIC8vIHVzZSBvbiBvciBiaW5kIHdoZXJlIHN1cHBvcnRlZFxuICB2YXIgb24gPSAkLmZuLm9uID8gJ29uJyA6ICdiaW5kJztcblxuICAvLyB1cGRhdGUgaGVpZ2h0cyBvbiBsb2FkIGFuZCByZXNpemUgZXZlbnRzXG4gICQod2luZG93KVtvbl0oJ2xvYWQnLCBmdW5jdGlvbiAoZXZlbnQpIHtcbiAgICBtYXRjaEhlaWdodC5fdXBkYXRlKGZhbHNlLCBldmVudCk7XG4gIH0pO1xuXG4gIC8vIHRocm90dGxlZCB1cGRhdGUgaGVpZ2h0cyBvbiByZXNpemUgZXZlbnRzXG4gICQod2luZG93KVtvbl0oJ3Jlc2l6ZSBvcmllbnRhdGlvbmNoYW5nZScsIGZ1bmN0aW9uIChldmVudCkge1xuICAgIG1hdGNoSGVpZ2h0Ll91cGRhdGUodHJ1ZSwgZXZlbnQpO1xuICB9KTtcbn0pOyIsIlwidXNlIHN0cmljdFwiO1xuXG4vKiEgbWF0Y2hNZWRpYSgpIHBvbHlmaWxsIC0gVGVzdCBhIENTUyBtZWRpYSB0eXBlL3F1ZXJ5IGluIEpTLiBBdXRob3JzICYgY29weXJpZ2h0IChjKSAyMDEyOiBTY290dCBKZWhsLCBQYXVsIElyaXNoLCBOaWNob2xhcyBaYWthcywgRGF2aWQgS25pZ2h0LiBEdWFsIE1JVC9CU0QgbGljZW5zZSAqL1xuXG53aW5kb3cubWF0Y2hNZWRpYSB8fCAod2luZG93Lm1hdGNoTWVkaWEgPSBmdW5jdGlvbiAoKSB7XG4gIFwidXNlIHN0cmljdFwiO1xuXG4gIC8vIEZvciBicm93c2VycyB0aGF0IHN1cHBvcnQgbWF0Y2hNZWRpdW0gYXBpIHN1Y2ggYXMgSUUgOSBhbmQgd2Via2l0XG4gIHZhciBzdHlsZU1lZGlhID0gd2luZG93LnN0eWxlTWVkaWEgfHwgd2luZG93Lm1lZGlhO1xuXG4gIC8vIEZvciB0aG9zZSB0aGF0IGRvbid0IHN1cHBvcnQgbWF0Y2hNZWRpdW1cbiAgaWYgKCFzdHlsZU1lZGlhKSB7XG4gICAgdmFyIHN0eWxlID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3R5bGUnKSxcbiAgICAgIHNjcmlwdCA9IGRvY3VtZW50LmdldEVsZW1lbnRzQnlUYWdOYW1lKCdzY3JpcHQnKVswXSxcbiAgICAgIGluZm8gPSBudWxsO1xuICAgIHN0eWxlLnR5cGUgPSAndGV4dC9jc3MnO1xuICAgIHN0eWxlLmlkID0gJ21hdGNobWVkaWFqcy10ZXN0JztcbiAgICBzY3JpcHQucGFyZW50Tm9kZS5pbnNlcnRCZWZvcmUoc3R5bGUsIHNjcmlwdCk7XG5cbiAgICAvLyAnc3R5bGUuY3VycmVudFN0eWxlJyBpcyB1c2VkIGJ5IElFIDw9IDggYW5kICd3aW5kb3cuZ2V0Q29tcHV0ZWRTdHlsZScgZm9yIGFsbCBvdGhlciBicm93c2Vyc1xuICAgIGluZm8gPSAnZ2V0Q29tcHV0ZWRTdHlsZScgaW4gd2luZG93ICYmIHdpbmRvdy5nZXRDb21wdXRlZFN0eWxlKHN0eWxlLCBudWxsKSB8fCBzdHlsZS5jdXJyZW50U3R5bGU7XG4gICAgc3R5bGVNZWRpYSA9IHtcbiAgICAgIG1hdGNoTWVkaXVtOiBmdW5jdGlvbiBtYXRjaE1lZGl1bShtZWRpYSkge1xuICAgICAgICB2YXIgdGV4dCA9ICdAbWVkaWEgJyArIG1lZGlhICsgJ3sgI21hdGNobWVkaWFqcy10ZXN0IHsgd2lkdGg6IDFweDsgfSB9JztcblxuICAgICAgICAvLyAnc3R5bGUuc3R5bGVTaGVldCcgaXMgdXNlZCBieSBJRSA8PSA4IGFuZCAnc3R5bGUudGV4dENvbnRlbnQnIGZvciBhbGwgb3RoZXIgYnJvd3NlcnNcbiAgICAgICAgaWYgKHN0eWxlLnN0eWxlU2hlZXQpIHtcbiAgICAgICAgICBzdHlsZS5zdHlsZVNoZWV0LmNzc1RleHQgPSB0ZXh0O1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIHN0eWxlLnRleHRDb250ZW50ID0gdGV4dDtcbiAgICAgICAgfVxuXG4gICAgICAgIC8vIFRlc3QgaWYgbWVkaWEgcXVlcnkgaXMgdHJ1ZSBvciBmYWxzZVxuICAgICAgICByZXR1cm4gaW5mby53aWR0aCA9PT0gJzFweCc7XG4gICAgICB9XG4gICAgfTtcbiAgfVxuICByZXR1cm4gZnVuY3Rpb24gKG1lZGlhKSB7XG4gICAgcmV0dXJuIHtcbiAgICAgIG1hdGNoZXM6IHN0eWxlTWVkaWEubWF0Y2hNZWRpdW0obWVkaWEgfHwgJ2FsbCcpLFxuICAgICAgbWVkaWE6IG1lZGlhIHx8ICdhbGwnXG4gICAgfTtcbiAgfTtcbn0oKSk7IiwiXCJ1c2Ugc3RyaWN0XCI7XG5cbmZ1bmN0aW9uIF90eXBlb2YobykgeyBcIkBiYWJlbC9oZWxwZXJzIC0gdHlwZW9mXCI7IHJldHVybiBfdHlwZW9mID0gXCJmdW5jdGlvblwiID09IHR5cGVvZiBTeW1ib2wgJiYgXCJzeW1ib2xcIiA9PSB0eXBlb2YgU3ltYm9sLml0ZXJhdG9yID8gZnVuY3Rpb24gKG8pIHsgcmV0dXJuIHR5cGVvZiBvOyB9IDogZnVuY3Rpb24gKG8pIHsgcmV0dXJuIG8gJiYgXCJmdW5jdGlvblwiID09IHR5cGVvZiBTeW1ib2wgJiYgby5jb25zdHJ1Y3RvciA9PT0gU3ltYm9sICYmIG8gIT09IFN5bWJvbC5wcm90b3R5cGUgPyBcInN5bWJvbFwiIDogdHlwZW9mIG87IH0sIF90eXBlb2Yobyk7IH1cbi8qIVxuICogRmxpY2tpdHkgUEFDS0FHRUQgdjIuMy4wXG4gKiBUb3VjaCwgcmVzcG9uc2l2ZSwgZmxpY2thYmxlIGNhcm91c2Vsc1xuICpcbiAqIExpY2Vuc2VkIEdQTHYzIGZvciBvcGVuIHNvdXJjZSB1c2VcbiAqIG9yIEZsaWNraXR5IENvbW1lcmNpYWwgTGljZW5zZSBmb3IgY29tbWVyY2lhbCB1c2VcbiAqXG4gKiBodHRwczovL2ZsaWNraXR5Lm1ldGFmaXp6eS5jb1xuICogQ29weXJpZ2h0IDIwMTUtMjAyMSBNZXRhZml6enlcbiAqL1xuXG4vKipcbiAqIEJyaWRnZXQgbWFrZXMgalF1ZXJ5IHdpZGdldHNcbiAqIHYyLjAuMVxuICogTUlUIGxpY2Vuc2VcbiAqL1xuXG4vKiBqc2hpbnQgYnJvd3NlcjogdHJ1ZSwgc3RyaWN0OiB0cnVlLCB1bmRlZjogdHJ1ZSwgdW51c2VkOiB0cnVlICovXG5cbihmdW5jdGlvbiAod2luZG93LCBmYWN0b3J5KSB7XG4gIC8vIHVuaXZlcnNhbCBtb2R1bGUgZGVmaW5pdGlvblxuICAvKmpzaGludCBzdHJpY3Q6IGZhbHNlICovIC8qIGdsb2JhbHMgZGVmaW5lLCBtb2R1bGUsIHJlcXVpcmUgKi9cbiAgaWYgKHR5cGVvZiBkZWZpbmUgPT0gJ2Z1bmN0aW9uJyAmJiBkZWZpbmUuYW1kKSB7XG4gICAgLy8gQU1EXG4gICAgZGVmaW5lKCdqcXVlcnktYnJpZGdldC9qcXVlcnktYnJpZGdldCcsIFsnanF1ZXJ5J10sIGZ1bmN0aW9uIChqUXVlcnkpIHtcbiAgICAgIHJldHVybiBmYWN0b3J5KHdpbmRvdywgalF1ZXJ5KTtcbiAgICB9KTtcbiAgfSBlbHNlIGlmICgodHlwZW9mIG1vZHVsZSA9PT0gXCJ1bmRlZmluZWRcIiA/IFwidW5kZWZpbmVkXCIgOiBfdHlwZW9mKG1vZHVsZSkpID09ICdvYmplY3QnICYmIG1vZHVsZS5leHBvcnRzKSB7XG4gICAgLy8gQ29tbW9uSlNcbiAgICBtb2R1bGUuZXhwb3J0cyA9IGZhY3Rvcnkod2luZG93LCByZXF1aXJlKCdqcXVlcnknKSk7XG4gIH0gZWxzZSB7XG4gICAgLy8gYnJvd3NlciBnbG9iYWxcbiAgICB3aW5kb3cualF1ZXJ5QnJpZGdldCA9IGZhY3Rvcnkod2luZG93LCB3aW5kb3cualF1ZXJ5KTtcbiAgfVxufSkod2luZG93LCBmdW5jdGlvbiBmYWN0b3J5KHdpbmRvdywgalF1ZXJ5KSB7XG4gICd1c2Ugc3RyaWN0JztcblxuICAvLyAtLS0tLSB1dGlscyAtLS0tLSAvL1xuICB2YXIgYXJyYXlTbGljZSA9IEFycmF5LnByb3RvdHlwZS5zbGljZTtcblxuICAvLyBoZWxwZXIgZnVuY3Rpb24gZm9yIGxvZ2dpbmcgZXJyb3JzXG4gIC8vICQuZXJyb3IgYnJlYWtzIGpRdWVyeSBjaGFpbmluZ1xuICB2YXIgY29uc29sZSA9IHdpbmRvdy5jb25zb2xlO1xuICB2YXIgbG9nRXJyb3IgPSB0eXBlb2YgY29uc29sZSA9PSAndW5kZWZpbmVkJyA/IGZ1bmN0aW9uICgpIHt9IDogZnVuY3Rpb24gKG1lc3NhZ2UpIHtcbiAgICBjb25zb2xlLmVycm9yKG1lc3NhZ2UpO1xuICB9O1xuXG4gIC8vIC0tLS0tIGpRdWVyeUJyaWRnZXQgLS0tLS0gLy9cblxuICBmdW5jdGlvbiBqUXVlcnlCcmlkZ2V0KG5hbWVzcGFjZSwgUGx1Z2luQ2xhc3MsICQpIHtcbiAgICAkID0gJCB8fCBqUXVlcnkgfHwgd2luZG93LmpRdWVyeTtcbiAgICBpZiAoISQpIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICAvLyBhZGQgb3B0aW9uIG1ldGhvZCAtPiAkKCkucGx1Z2luKCdvcHRpb24nLCB7Li4ufSlcbiAgICBpZiAoIVBsdWdpbkNsYXNzLnByb3RvdHlwZS5vcHRpb24pIHtcbiAgICAgIC8vIG9wdGlvbiBzZXR0ZXJcbiAgICAgIFBsdWdpbkNsYXNzLnByb3RvdHlwZS5vcHRpb24gPSBmdW5jdGlvbiAob3B0cykge1xuICAgICAgICAvLyBiYWlsIG91dCBpZiBub3QgYW4gb2JqZWN0XG4gICAgICAgIGlmICghJC5pc1BsYWluT2JqZWN0KG9wdHMpKSB7XG4gICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIHRoaXMub3B0aW9ucyA9ICQuZXh0ZW5kKHRydWUsIHRoaXMub3B0aW9ucywgb3B0cyk7XG4gICAgICB9O1xuICAgIH1cblxuICAgIC8vIG1ha2UgalF1ZXJ5IHBsdWdpblxuICAgICQuZm5bbmFtZXNwYWNlXSA9IGZ1bmN0aW9uIChhcmcwIC8qLCBhcmcxICovKSB7XG4gICAgICBpZiAodHlwZW9mIGFyZzAgPT0gJ3N0cmluZycpIHtcbiAgICAgICAgLy8gbWV0aG9kIGNhbGwgJCgpLnBsdWdpbiggJ21ldGhvZE5hbWUnLCB7IG9wdGlvbnMgfSApXG4gICAgICAgIC8vIHNoaWZ0IGFyZ3VtZW50cyBieSAxXG4gICAgICAgIHZhciBhcmdzID0gYXJyYXlTbGljZS5jYWxsKGFyZ3VtZW50cywgMSk7XG4gICAgICAgIHJldHVybiBtZXRob2RDYWxsKHRoaXMsIGFyZzAsIGFyZ3MpO1xuICAgICAgfVxuICAgICAgLy8ganVzdCAkKCkucGx1Z2luKHsgb3B0aW9ucyB9KVxuICAgICAgcGxhaW5DYWxsKHRoaXMsIGFyZzApO1xuICAgICAgcmV0dXJuIHRoaXM7XG4gICAgfTtcblxuICAgIC8vICQoKS5wbHVnaW4oJ21ldGhvZE5hbWUnKVxuICAgIGZ1bmN0aW9uIG1ldGhvZENhbGwoJGVsZW1zLCBtZXRob2ROYW1lLCBhcmdzKSB7XG4gICAgICB2YXIgcmV0dXJuVmFsdWU7XG4gICAgICB2YXIgcGx1Z2luTWV0aG9kU3RyID0gJyQoKS4nICsgbmFtZXNwYWNlICsgJyhcIicgKyBtZXRob2ROYW1lICsgJ1wiKSc7XG4gICAgICAkZWxlbXMuZWFjaChmdW5jdGlvbiAoaSwgZWxlbSkge1xuICAgICAgICAvLyBnZXQgaW5zdGFuY2VcbiAgICAgICAgdmFyIGluc3RhbmNlID0gJC5kYXRhKGVsZW0sIG5hbWVzcGFjZSk7XG4gICAgICAgIGlmICghaW5zdGFuY2UpIHtcbiAgICAgICAgICBsb2dFcnJvcihuYW1lc3BhY2UgKyAnIG5vdCBpbml0aWFsaXplZC4gQ2Fubm90IGNhbGwgbWV0aG9kcywgaS5lLiAnICsgcGx1Z2luTWV0aG9kU3RyKTtcbiAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgICAgdmFyIG1ldGhvZCA9IGluc3RhbmNlW21ldGhvZE5hbWVdO1xuICAgICAgICBpZiAoIW1ldGhvZCB8fCBtZXRob2ROYW1lLmNoYXJBdCgwKSA9PSAnXycpIHtcbiAgICAgICAgICBsb2dFcnJvcihwbHVnaW5NZXRob2RTdHIgKyAnIGlzIG5vdCBhIHZhbGlkIG1ldGhvZCcpO1xuICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuXG4gICAgICAgIC8vIGFwcGx5IG1ldGhvZCwgZ2V0IHJldHVybiB2YWx1ZVxuICAgICAgICB2YXIgdmFsdWUgPSBtZXRob2QuYXBwbHkoaW5zdGFuY2UsIGFyZ3MpO1xuICAgICAgICAvLyBzZXQgcmV0dXJuIHZhbHVlIGlmIHZhbHVlIGlzIHJldHVybmVkLCB1c2Ugb25seSBmaXJzdCB2YWx1ZVxuICAgICAgICByZXR1cm5WYWx1ZSA9IHJldHVyblZhbHVlID09PSB1bmRlZmluZWQgPyB2YWx1ZSA6IHJldHVyblZhbHVlO1xuICAgICAgfSk7XG4gICAgICByZXR1cm4gcmV0dXJuVmFsdWUgIT09IHVuZGVmaW5lZCA/IHJldHVyblZhbHVlIDogJGVsZW1zO1xuICAgIH1cbiAgICBmdW5jdGlvbiBwbGFpbkNhbGwoJGVsZW1zLCBvcHRpb25zKSB7XG4gICAgICAkZWxlbXMuZWFjaChmdW5jdGlvbiAoaSwgZWxlbSkge1xuICAgICAgICB2YXIgaW5zdGFuY2UgPSAkLmRhdGEoZWxlbSwgbmFtZXNwYWNlKTtcbiAgICAgICAgaWYgKGluc3RhbmNlKSB7XG4gICAgICAgICAgLy8gc2V0IG9wdGlvbnMgJiBpbml0XG4gICAgICAgICAgaW5zdGFuY2Uub3B0aW9uKG9wdGlvbnMpO1xuICAgICAgICAgIGluc3RhbmNlLl9pbml0KCk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgLy8gaW5pdGlhbGl6ZSBuZXcgaW5zdGFuY2VcbiAgICAgICAgICBpbnN0YW5jZSA9IG5ldyBQbHVnaW5DbGFzcyhlbGVtLCBvcHRpb25zKTtcbiAgICAgICAgICAkLmRhdGEoZWxlbSwgbmFtZXNwYWNlLCBpbnN0YW5jZSk7XG4gICAgICAgIH1cbiAgICAgIH0pO1xuICAgIH1cbiAgICB1cGRhdGVKUXVlcnkoJCk7XG4gIH1cblxuICAvLyAtLS0tLSB1cGRhdGVKUXVlcnkgLS0tLS0gLy9cblxuICAvLyBzZXQgJC5icmlkZ2V0IGZvciB2MSBiYWNrd2FyZHMgY29tcGF0aWJpbGl0eVxuICBmdW5jdGlvbiB1cGRhdGVKUXVlcnkoJCkge1xuICAgIGlmICghJCB8fCAkICYmICQuYnJpZGdldCkge1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICAkLmJyaWRnZXQgPSBqUXVlcnlCcmlkZ2V0O1xuICB9XG4gIHVwZGF0ZUpRdWVyeShqUXVlcnkgfHwgd2luZG93LmpRdWVyeSk7XG5cbiAgLy8gLS0tLS0gIC0tLS0tIC8vXG5cbiAgcmV0dXJuIGpRdWVyeUJyaWRnZXQ7XG59KTtcblxuLyoqXG4gKiBFdkVtaXR0ZXIgdjEuMS4wXG4gKiBMaWwnIGV2ZW50IGVtaXR0ZXJcbiAqIE1JVCBMaWNlbnNlXG4gKi9cblxuLyoganNoaW50IHVudXNlZDogdHJ1ZSwgdW5kZWY6IHRydWUsIHN0cmljdDogdHJ1ZSAqL1xuXG4oZnVuY3Rpb24gKGdsb2JhbCwgZmFjdG9yeSkge1xuICAvLyB1bml2ZXJzYWwgbW9kdWxlIGRlZmluaXRpb25cbiAgLyoganNoaW50IHN0cmljdDogZmFsc2UgKi8gLyogZ2xvYmFscyBkZWZpbmUsIG1vZHVsZSwgd2luZG93ICovXG4gIGlmICh0eXBlb2YgZGVmaW5lID09ICdmdW5jdGlvbicgJiYgZGVmaW5lLmFtZCkge1xuICAgIC8vIEFNRCAtIFJlcXVpcmVKU1xuICAgIGRlZmluZSgnZXYtZW1pdHRlci9ldi1lbWl0dGVyJywgZmFjdG9yeSk7XG4gIH0gZWxzZSBpZiAoKHR5cGVvZiBtb2R1bGUgPT09IFwidW5kZWZpbmVkXCIgPyBcInVuZGVmaW5lZFwiIDogX3R5cGVvZihtb2R1bGUpKSA9PSAnb2JqZWN0JyAmJiBtb2R1bGUuZXhwb3J0cykge1xuICAgIC8vIENvbW1vbkpTIC0gQnJvd3NlcmlmeSwgV2VicGFja1xuICAgIG1vZHVsZS5leHBvcnRzID0gZmFjdG9yeSgpO1xuICB9IGVsc2Uge1xuICAgIC8vIEJyb3dzZXIgZ2xvYmFsc1xuICAgIGdsb2JhbC5FdkVtaXR0ZXIgPSBmYWN0b3J5KCk7XG4gIH1cbn0pKHR5cGVvZiB3aW5kb3cgIT0gJ3VuZGVmaW5lZCcgPyB3aW5kb3cgOiB2b2lkIDAsIGZ1bmN0aW9uICgpIHtcbiAgZnVuY3Rpb24gRXZFbWl0dGVyKCkge31cbiAgdmFyIHByb3RvID0gRXZFbWl0dGVyLnByb3RvdHlwZTtcbiAgcHJvdG8ub24gPSBmdW5jdGlvbiAoZXZlbnROYW1lLCBsaXN0ZW5lcikge1xuICAgIGlmICghZXZlbnROYW1lIHx8ICFsaXN0ZW5lcikge1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICAvLyBzZXQgZXZlbnRzIGhhc2hcbiAgICB2YXIgZXZlbnRzID0gdGhpcy5fZXZlbnRzID0gdGhpcy5fZXZlbnRzIHx8IHt9O1xuICAgIC8vIHNldCBsaXN0ZW5lcnMgYXJyYXlcbiAgICB2YXIgbGlzdGVuZXJzID0gZXZlbnRzW2V2ZW50TmFtZV0gPSBldmVudHNbZXZlbnROYW1lXSB8fCBbXTtcbiAgICAvLyBvbmx5IGFkZCBvbmNlXG4gICAgaWYgKGxpc3RlbmVycy5pbmRleE9mKGxpc3RlbmVyKSA9PSAtMSkge1xuICAgICAgbGlzdGVuZXJzLnB1c2gobGlzdGVuZXIpO1xuICAgIH1cbiAgICByZXR1cm4gdGhpcztcbiAgfTtcbiAgcHJvdG8ub25jZSA9IGZ1bmN0aW9uIChldmVudE5hbWUsIGxpc3RlbmVyKSB7XG4gICAgaWYgKCFldmVudE5hbWUgfHwgIWxpc3RlbmVyKSB7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIC8vIGFkZCBldmVudFxuICAgIHRoaXMub24oZXZlbnROYW1lLCBsaXN0ZW5lcik7XG4gICAgLy8gc2V0IG9uY2UgZmxhZ1xuICAgIC8vIHNldCBvbmNlRXZlbnRzIGhhc2hcbiAgICB2YXIgb25jZUV2ZW50cyA9IHRoaXMuX29uY2VFdmVudHMgPSB0aGlzLl9vbmNlRXZlbnRzIHx8IHt9O1xuICAgIC8vIHNldCBvbmNlTGlzdGVuZXJzIG9iamVjdFxuICAgIHZhciBvbmNlTGlzdGVuZXJzID0gb25jZUV2ZW50c1tldmVudE5hbWVdID0gb25jZUV2ZW50c1tldmVudE5hbWVdIHx8IHt9O1xuICAgIC8vIHNldCBmbGFnXG4gICAgb25jZUxpc3RlbmVyc1tsaXN0ZW5lcl0gPSB0cnVlO1xuICAgIHJldHVybiB0aGlzO1xuICB9O1xuICBwcm90by5vZmYgPSBmdW5jdGlvbiAoZXZlbnROYW1lLCBsaXN0ZW5lcikge1xuICAgIHZhciBsaXN0ZW5lcnMgPSB0aGlzLl9ldmVudHMgJiYgdGhpcy5fZXZlbnRzW2V2ZW50TmFtZV07XG4gICAgaWYgKCFsaXN0ZW5lcnMgfHwgIWxpc3RlbmVycy5sZW5ndGgpIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgdmFyIGluZGV4ID0gbGlzdGVuZXJzLmluZGV4T2YobGlzdGVuZXIpO1xuICAgIGlmIChpbmRleCAhPSAtMSkge1xuICAgICAgbGlzdGVuZXJzLnNwbGljZShpbmRleCwgMSk7XG4gICAgfVxuICAgIHJldHVybiB0aGlzO1xuICB9O1xuICBwcm90by5lbWl0RXZlbnQgPSBmdW5jdGlvbiAoZXZlbnROYW1lLCBhcmdzKSB7XG4gICAgdmFyIGxpc3RlbmVycyA9IHRoaXMuX2V2ZW50cyAmJiB0aGlzLl9ldmVudHNbZXZlbnROYW1lXTtcbiAgICBpZiAoIWxpc3RlbmVycyB8fCAhbGlzdGVuZXJzLmxlbmd0aCkge1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICAvLyBjb3B5IG92ZXIgdG8gYXZvaWQgaW50ZXJmZXJlbmNlIGlmIC5vZmYoKSBpbiBsaXN0ZW5lclxuICAgIGxpc3RlbmVycyA9IGxpc3RlbmVycy5zbGljZSgwKTtcbiAgICBhcmdzID0gYXJncyB8fCBbXTtcbiAgICAvLyBvbmNlIHN0dWZmXG4gICAgdmFyIG9uY2VMaXN0ZW5lcnMgPSB0aGlzLl9vbmNlRXZlbnRzICYmIHRoaXMuX29uY2VFdmVudHNbZXZlbnROYW1lXTtcbiAgICBmb3IgKHZhciBpID0gMDsgaSA8IGxpc3RlbmVycy5sZW5ndGg7IGkrKykge1xuICAgICAgdmFyIGxpc3RlbmVyID0gbGlzdGVuZXJzW2ldO1xuICAgICAgdmFyIGlzT25jZSA9IG9uY2VMaXN0ZW5lcnMgJiYgb25jZUxpc3RlbmVyc1tsaXN0ZW5lcl07XG4gICAgICBpZiAoaXNPbmNlKSB7XG4gICAgICAgIC8vIHJlbW92ZSBsaXN0ZW5lclxuICAgICAgICAvLyByZW1vdmUgYmVmb3JlIHRyaWdnZXIgdG8gcHJldmVudCByZWN1cnNpb25cbiAgICAgICAgdGhpcy5vZmYoZXZlbnROYW1lLCBsaXN0ZW5lcik7XG4gICAgICAgIC8vIHVuc2V0IG9uY2UgZmxhZ1xuICAgICAgICBkZWxldGUgb25jZUxpc3RlbmVyc1tsaXN0ZW5lcl07XG4gICAgICB9XG4gICAgICAvLyB0cmlnZ2VyIGxpc3RlbmVyXG4gICAgICBsaXN0ZW5lci5hcHBseSh0aGlzLCBhcmdzKTtcbiAgICB9XG4gICAgcmV0dXJuIHRoaXM7XG4gIH07XG4gIHByb3RvLmFsbE9mZiA9IGZ1bmN0aW9uICgpIHtcbiAgICBkZWxldGUgdGhpcy5fZXZlbnRzO1xuICAgIGRlbGV0ZSB0aGlzLl9vbmNlRXZlbnRzO1xuICB9O1xuICByZXR1cm4gRXZFbWl0dGVyO1xufSk7XG5cbi8qIVxuICogZ2V0U2l6ZSB2Mi4wLjNcbiAqIG1lYXN1cmUgc2l6ZSBvZiBlbGVtZW50c1xuICogTUlUIGxpY2Vuc2VcbiAqL1xuXG4vKiBqc2hpbnQgYnJvd3NlcjogdHJ1ZSwgc3RyaWN0OiB0cnVlLCB1bmRlZjogdHJ1ZSwgdW51c2VkOiB0cnVlICovXG4vKiBnbG9iYWxzIGNvbnNvbGU6IGZhbHNlICovXG5cbihmdW5jdGlvbiAod2luZG93LCBmYWN0b3J5KSB7XG4gIC8qIGpzaGludCBzdHJpY3Q6IGZhbHNlICovIC8qIGdsb2JhbHMgZGVmaW5lLCBtb2R1bGUgKi9cbiAgaWYgKHR5cGVvZiBkZWZpbmUgPT0gJ2Z1bmN0aW9uJyAmJiBkZWZpbmUuYW1kKSB7XG4gICAgLy8gQU1EXG4gICAgZGVmaW5lKCdnZXQtc2l6ZS9nZXQtc2l6ZScsIGZhY3RvcnkpO1xuICB9IGVsc2UgaWYgKCh0eXBlb2YgbW9kdWxlID09PSBcInVuZGVmaW5lZFwiID8gXCJ1bmRlZmluZWRcIiA6IF90eXBlb2YobW9kdWxlKSkgPT0gJ29iamVjdCcgJiYgbW9kdWxlLmV4cG9ydHMpIHtcbiAgICAvLyBDb21tb25KU1xuICAgIG1vZHVsZS5leHBvcnRzID0gZmFjdG9yeSgpO1xuICB9IGVsc2Uge1xuICAgIC8vIGJyb3dzZXIgZ2xvYmFsXG4gICAgd2luZG93LmdldFNpemUgPSBmYWN0b3J5KCk7XG4gIH1cbn0pKHdpbmRvdywgZnVuY3Rpb24gZmFjdG9yeSgpIHtcbiAgJ3VzZSBzdHJpY3QnO1xuXG4gIC8vIC0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tIGhlbHBlcnMgLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0gLy9cblxuICAvLyBnZXQgYSBudW1iZXIgZnJvbSBhIHN0cmluZywgbm90IGEgcGVyY2VudGFnZVxuICBmdW5jdGlvbiBnZXRTdHlsZVNpemUodmFsdWUpIHtcbiAgICB2YXIgbnVtID0gcGFyc2VGbG9hdCh2YWx1ZSk7XG4gICAgLy8gbm90IGEgcGVyY2VudCBsaWtlICcxMDAlJywgYW5kIGEgbnVtYmVyXG4gICAgdmFyIGlzVmFsaWQgPSB2YWx1ZS5pbmRleE9mKCclJykgPT0gLTEgJiYgIWlzTmFOKG51bSk7XG4gICAgcmV0dXJuIGlzVmFsaWQgJiYgbnVtO1xuICB9XG4gIGZ1bmN0aW9uIG5vb3AoKSB7fVxuICB2YXIgbG9nRXJyb3IgPSB0eXBlb2YgY29uc29sZSA9PSAndW5kZWZpbmVkJyA/IG5vb3AgOiBmdW5jdGlvbiAobWVzc2FnZSkge1xuICAgIGNvbnNvbGUuZXJyb3IobWVzc2FnZSk7XG4gIH07XG5cbiAgLy8gLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0gbWVhc3VyZW1lbnRzIC0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tIC8vXG5cbiAgdmFyIG1lYXN1cmVtZW50cyA9IFsncGFkZGluZ0xlZnQnLCAncGFkZGluZ1JpZ2h0JywgJ3BhZGRpbmdUb3AnLCAncGFkZGluZ0JvdHRvbScsICdtYXJnaW5MZWZ0JywgJ21hcmdpblJpZ2h0JywgJ21hcmdpblRvcCcsICdtYXJnaW5Cb3R0b20nLCAnYm9yZGVyTGVmdFdpZHRoJywgJ2JvcmRlclJpZ2h0V2lkdGgnLCAnYm9yZGVyVG9wV2lkdGgnLCAnYm9yZGVyQm90dG9tV2lkdGgnXTtcbiAgdmFyIG1lYXN1cmVtZW50c0xlbmd0aCA9IG1lYXN1cmVtZW50cy5sZW5ndGg7XG4gIGZ1bmN0aW9uIGdldFplcm9TaXplKCkge1xuICAgIHZhciBzaXplID0ge1xuICAgICAgd2lkdGg6IDAsXG4gICAgICBoZWlnaHQ6IDAsXG4gICAgICBpbm5lcldpZHRoOiAwLFxuICAgICAgaW5uZXJIZWlnaHQ6IDAsXG4gICAgICBvdXRlcldpZHRoOiAwLFxuICAgICAgb3V0ZXJIZWlnaHQ6IDBcbiAgICB9O1xuICAgIGZvciAodmFyIGkgPSAwOyBpIDwgbWVhc3VyZW1lbnRzTGVuZ3RoOyBpKyspIHtcbiAgICAgIHZhciBtZWFzdXJlbWVudCA9IG1lYXN1cmVtZW50c1tpXTtcbiAgICAgIHNpemVbbWVhc3VyZW1lbnRdID0gMDtcbiAgICB9XG4gICAgcmV0dXJuIHNpemU7XG4gIH1cblxuICAvLyAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLSBnZXRTdHlsZSAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLSAvL1xuXG4gIC8qKlxuICAgKiBnZXRTdHlsZSwgZ2V0IHN0eWxlIG9mIGVsZW1lbnQsIGNoZWNrIGZvciBGaXJlZm94IGJ1Z1xuICAgKiBodHRwczovL2J1Z3ppbGxhLm1vemlsbGEub3JnL3Nob3dfYnVnLmNnaT9pZD01NDgzOTdcbiAgICovXG4gIGZ1bmN0aW9uIGdldFN0eWxlKGVsZW0pIHtcbiAgICB2YXIgc3R5bGUgPSBnZXRDb21wdXRlZFN0eWxlKGVsZW0pO1xuICAgIGlmICghc3R5bGUpIHtcbiAgICAgIGxvZ0Vycm9yKCdTdHlsZSByZXR1cm5lZCAnICsgc3R5bGUgKyAnLiBBcmUgeW91IHJ1bm5pbmcgdGhpcyBjb2RlIGluIGEgaGlkZGVuIGlmcmFtZSBvbiBGaXJlZm94PyAnICsgJ1NlZSBodHRwczovL2JpdC5seS9nZXRzaXplYnVnMScpO1xuICAgIH1cbiAgICByZXR1cm4gc3R5bGU7XG4gIH1cblxuICAvLyAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLSBzZXR1cCAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLSAvL1xuXG4gIHZhciBpc1NldHVwID0gZmFsc2U7XG4gIHZhciBpc0JveFNpemVPdXRlcjtcblxuICAvKipcbiAgICogc2V0dXBcbiAgICogY2hlY2sgaXNCb3hTaXplck91dGVyXG4gICAqIGRvIG9uIGZpcnN0IGdldFNpemUoKSByYXRoZXIgdGhhbiBvbiBwYWdlIGxvYWQgZm9yIEZpcmVmb3ggYnVnXG4gICAqL1xuICBmdW5jdGlvbiBzZXR1cCgpIHtcbiAgICAvLyBzZXR1cCBvbmNlXG4gICAgaWYgKGlzU2V0dXApIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaXNTZXR1cCA9IHRydWU7XG5cbiAgICAvLyAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLSBib3ggc2l6aW5nIC0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tIC8vXG5cbiAgICAvKipcbiAgICAgKiBDaHJvbWUgJiBTYWZhcmkgbWVhc3VyZSB0aGUgb3V0ZXItd2lkdGggb24gc3R5bGUud2lkdGggb24gYm9yZGVyLWJveCBlbGVtc1xuICAgICAqIElFMTEgJiBGaXJlZm94PDI5IG1lYXN1cmVzIHRoZSBpbm5lci13aWR0aFxuICAgICAqL1xuICAgIHZhciBkaXYgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICBkaXYuc3R5bGUud2lkdGggPSAnMjAwcHgnO1xuICAgIGRpdi5zdHlsZS5wYWRkaW5nID0gJzFweCAycHggM3B4IDRweCc7XG4gICAgZGl2LnN0eWxlLmJvcmRlclN0eWxlID0gJ3NvbGlkJztcbiAgICBkaXYuc3R5bGUuYm9yZGVyV2lkdGggPSAnMXB4IDJweCAzcHggNHB4JztcbiAgICBkaXYuc3R5bGUuYm94U2l6aW5nID0gJ2JvcmRlci1ib3gnO1xuICAgIHZhciBib2R5ID0gZG9jdW1lbnQuYm9keSB8fCBkb2N1bWVudC5kb2N1bWVudEVsZW1lbnQ7XG4gICAgYm9keS5hcHBlbmRDaGlsZChkaXYpO1xuICAgIHZhciBzdHlsZSA9IGdldFN0eWxlKGRpdik7XG4gICAgLy8gcm91bmQgdmFsdWUgZm9yIGJyb3dzZXIgem9vbS4gZGVzYW5kcm8vbWFzb25yeSM5MjhcbiAgICBpc0JveFNpemVPdXRlciA9IE1hdGgucm91bmQoZ2V0U3R5bGVTaXplKHN0eWxlLndpZHRoKSkgPT0gMjAwO1xuICAgIGdldFNpemUuaXNCb3hTaXplT3V0ZXIgPSBpc0JveFNpemVPdXRlcjtcbiAgICBib2R5LnJlbW92ZUNoaWxkKGRpdik7XG4gIH1cblxuICAvLyAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLSBnZXRTaXplIC0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tIC8vXG5cbiAgZnVuY3Rpb24gZ2V0U2l6ZShlbGVtKSB7XG4gICAgc2V0dXAoKTtcblxuICAgIC8vIHVzZSBxdWVyeVNlbGV0b3IgaWYgZWxlbSBpcyBzdHJpbmdcbiAgICBpZiAodHlwZW9mIGVsZW0gPT0gJ3N0cmluZycpIHtcbiAgICAgIGVsZW0gPSBkb2N1bWVudC5xdWVyeVNlbGVjdG9yKGVsZW0pO1xuICAgIH1cblxuICAgIC8vIGRvIG5vdCBwcm9jZWVkIG9uIG5vbi1vYmplY3RzXG4gICAgaWYgKCFlbGVtIHx8IF90eXBlb2YoZWxlbSkgIT0gJ29iamVjdCcgfHwgIWVsZW0ubm9kZVR5cGUpIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgdmFyIHN0eWxlID0gZ2V0U3R5bGUoZWxlbSk7XG5cbiAgICAvLyBpZiBoaWRkZW4sIGV2ZXJ5dGhpbmcgaXMgMFxuICAgIGlmIChzdHlsZS5kaXNwbGF5ID09ICdub25lJykge1xuICAgICAgcmV0dXJuIGdldFplcm9TaXplKCk7XG4gICAgfVxuICAgIHZhciBzaXplID0ge307XG4gICAgc2l6ZS53aWR0aCA9IGVsZW0ub2Zmc2V0V2lkdGg7XG4gICAgc2l6ZS5oZWlnaHQgPSBlbGVtLm9mZnNldEhlaWdodDtcbiAgICB2YXIgaXNCb3JkZXJCb3ggPSBzaXplLmlzQm9yZGVyQm94ID0gc3R5bGUuYm94U2l6aW5nID09ICdib3JkZXItYm94JztcblxuICAgIC8vIGdldCBhbGwgbWVhc3VyZW1lbnRzXG4gICAgZm9yICh2YXIgaSA9IDA7IGkgPCBtZWFzdXJlbWVudHNMZW5ndGg7IGkrKykge1xuICAgICAgdmFyIG1lYXN1cmVtZW50ID0gbWVhc3VyZW1lbnRzW2ldO1xuICAgICAgdmFyIHZhbHVlID0gc3R5bGVbbWVhc3VyZW1lbnRdO1xuICAgICAgdmFyIG51bSA9IHBhcnNlRmxvYXQodmFsdWUpO1xuICAgICAgLy8gYW55ICdhdXRvJywgJ21lZGl1bScgdmFsdWUgd2lsbCBiZSAwXG4gICAgICBzaXplW21lYXN1cmVtZW50XSA9ICFpc05hTihudW0pID8gbnVtIDogMDtcbiAgICB9XG4gICAgdmFyIHBhZGRpbmdXaWR0aCA9IHNpemUucGFkZGluZ0xlZnQgKyBzaXplLnBhZGRpbmdSaWdodDtcbiAgICB2YXIgcGFkZGluZ0hlaWdodCA9IHNpemUucGFkZGluZ1RvcCArIHNpemUucGFkZGluZ0JvdHRvbTtcbiAgICB2YXIgbWFyZ2luV2lkdGggPSBzaXplLm1hcmdpbkxlZnQgKyBzaXplLm1hcmdpblJpZ2h0O1xuICAgIHZhciBtYXJnaW5IZWlnaHQgPSBzaXplLm1hcmdpblRvcCArIHNpemUubWFyZ2luQm90dG9tO1xuICAgIHZhciBib3JkZXJXaWR0aCA9IHNpemUuYm9yZGVyTGVmdFdpZHRoICsgc2l6ZS5ib3JkZXJSaWdodFdpZHRoO1xuICAgIHZhciBib3JkZXJIZWlnaHQgPSBzaXplLmJvcmRlclRvcFdpZHRoICsgc2l6ZS5ib3JkZXJCb3R0b21XaWR0aDtcbiAgICB2YXIgaXNCb3JkZXJCb3hTaXplT3V0ZXIgPSBpc0JvcmRlckJveCAmJiBpc0JveFNpemVPdXRlcjtcblxuICAgIC8vIG92ZXJ3cml0ZSB3aWR0aCBhbmQgaGVpZ2h0IGlmIHdlIGNhbiBnZXQgaXQgZnJvbSBzdHlsZVxuICAgIHZhciBzdHlsZVdpZHRoID0gZ2V0U3R5bGVTaXplKHN0eWxlLndpZHRoKTtcbiAgICBpZiAoc3R5bGVXaWR0aCAhPT0gZmFsc2UpIHtcbiAgICAgIHNpemUud2lkdGggPSBzdHlsZVdpZHRoICsgKFxuICAgICAgLy8gYWRkIHBhZGRpbmcgYW5kIGJvcmRlciB1bmxlc3MgaXQncyBhbHJlYWR5IGluY2x1ZGluZyBpdFxuICAgICAgaXNCb3JkZXJCb3hTaXplT3V0ZXIgPyAwIDogcGFkZGluZ1dpZHRoICsgYm9yZGVyV2lkdGgpO1xuICAgIH1cbiAgICB2YXIgc3R5bGVIZWlnaHQgPSBnZXRTdHlsZVNpemUoc3R5bGUuaGVpZ2h0KTtcbiAgICBpZiAoc3R5bGVIZWlnaHQgIT09IGZhbHNlKSB7XG4gICAgICBzaXplLmhlaWdodCA9IHN0eWxlSGVpZ2h0ICsgKFxuICAgICAgLy8gYWRkIHBhZGRpbmcgYW5kIGJvcmRlciB1bmxlc3MgaXQncyBhbHJlYWR5IGluY2x1ZGluZyBpdFxuICAgICAgaXNCb3JkZXJCb3hTaXplT3V0ZXIgPyAwIDogcGFkZGluZ0hlaWdodCArIGJvcmRlckhlaWdodCk7XG4gICAgfVxuICAgIHNpemUuaW5uZXJXaWR0aCA9IHNpemUud2lkdGggLSAocGFkZGluZ1dpZHRoICsgYm9yZGVyV2lkdGgpO1xuICAgIHNpemUuaW5uZXJIZWlnaHQgPSBzaXplLmhlaWdodCAtIChwYWRkaW5nSGVpZ2h0ICsgYm9yZGVySGVpZ2h0KTtcbiAgICBzaXplLm91dGVyV2lkdGggPSBzaXplLndpZHRoICsgbWFyZ2luV2lkdGg7XG4gICAgc2l6ZS5vdXRlckhlaWdodCA9IHNpemUuaGVpZ2h0ICsgbWFyZ2luSGVpZ2h0O1xuICAgIHJldHVybiBzaXplO1xuICB9XG4gIHJldHVybiBnZXRTaXplO1xufSk7XG5cbi8qKlxuICogbWF0Y2hlc1NlbGVjdG9yIHYyLjAuMlxuICogbWF0Y2hlc1NlbGVjdG9yKCBlbGVtZW50LCAnLnNlbGVjdG9yJyApXG4gKiBNSVQgbGljZW5zZVxuICovXG5cbi8qanNoaW50IGJyb3dzZXI6IHRydWUsIHN0cmljdDogdHJ1ZSwgdW5kZWY6IHRydWUsIHVudXNlZDogdHJ1ZSAqL1xuXG4oZnVuY3Rpb24gKHdpbmRvdywgZmFjdG9yeSkge1xuICAvKmdsb2JhbCBkZWZpbmU6IGZhbHNlLCBtb2R1bGU6IGZhbHNlICovXG4gICd1c2Ugc3RyaWN0JztcblxuICAvLyB1bml2ZXJzYWwgbW9kdWxlIGRlZmluaXRpb25cbiAgaWYgKHR5cGVvZiBkZWZpbmUgPT0gJ2Z1bmN0aW9uJyAmJiBkZWZpbmUuYW1kKSB7XG4gICAgLy8gQU1EXG4gICAgZGVmaW5lKCdkZXNhbmRyby1tYXRjaGVzLXNlbGVjdG9yL21hdGNoZXMtc2VsZWN0b3InLCBmYWN0b3J5KTtcbiAgfSBlbHNlIGlmICgodHlwZW9mIG1vZHVsZSA9PT0gXCJ1bmRlZmluZWRcIiA/IFwidW5kZWZpbmVkXCIgOiBfdHlwZW9mKG1vZHVsZSkpID09ICdvYmplY3QnICYmIG1vZHVsZS5leHBvcnRzKSB7XG4gICAgLy8gQ29tbW9uSlNcbiAgICBtb2R1bGUuZXhwb3J0cyA9IGZhY3RvcnkoKTtcbiAgfSBlbHNlIHtcbiAgICAvLyBicm93c2VyIGdsb2JhbFxuICAgIHdpbmRvdy5tYXRjaGVzU2VsZWN0b3IgPSBmYWN0b3J5KCk7XG4gIH1cbn0pKHdpbmRvdywgZnVuY3Rpb24gZmFjdG9yeSgpIHtcbiAgJ3VzZSBzdHJpY3QnO1xuXG4gIHZhciBtYXRjaGVzTWV0aG9kID0gZnVuY3Rpb24gKCkge1xuICAgIHZhciBFbGVtUHJvdG8gPSB3aW5kb3cuRWxlbWVudC5wcm90b3R5cGU7XG4gICAgLy8gY2hlY2sgZm9yIHRoZSBzdGFuZGFyZCBtZXRob2QgbmFtZSBmaXJzdFxuICAgIGlmIChFbGVtUHJvdG8ubWF0Y2hlcykge1xuICAgICAgcmV0dXJuICdtYXRjaGVzJztcbiAgICB9XG4gICAgLy8gY2hlY2sgdW4tcHJlZml4ZWRcbiAgICBpZiAoRWxlbVByb3RvLm1hdGNoZXNTZWxlY3Rvcikge1xuICAgICAgcmV0dXJuICdtYXRjaGVzU2VsZWN0b3InO1xuICAgIH1cbiAgICAvLyBjaGVjayB2ZW5kb3IgcHJlZml4ZXNcbiAgICB2YXIgcHJlZml4ZXMgPSBbJ3dlYmtpdCcsICdtb3onLCAnbXMnLCAnbyddO1xuICAgIGZvciAodmFyIGkgPSAwOyBpIDwgcHJlZml4ZXMubGVuZ3RoOyBpKyspIHtcbiAgICAgIHZhciBwcmVmaXggPSBwcmVmaXhlc1tpXTtcbiAgICAgIHZhciBtZXRob2QgPSBwcmVmaXggKyAnTWF0Y2hlc1NlbGVjdG9yJztcbiAgICAgIGlmIChFbGVtUHJvdG9bbWV0aG9kXSkge1xuICAgICAgICByZXR1cm4gbWV0aG9kO1xuICAgICAgfVxuICAgIH1cbiAgfSgpO1xuICByZXR1cm4gZnVuY3Rpb24gbWF0Y2hlc1NlbGVjdG9yKGVsZW0sIHNlbGVjdG9yKSB7XG4gICAgcmV0dXJuIGVsZW1bbWF0Y2hlc01ldGhvZF0oc2VsZWN0b3IpO1xuICB9O1xufSk7XG5cbi8qKlxuICogRml6enkgVUkgdXRpbHMgdjIuMC43XG4gKiBNSVQgbGljZW5zZVxuICovXG5cbi8qanNoaW50IGJyb3dzZXI6IHRydWUsIHVuZGVmOiB0cnVlLCB1bnVzZWQ6IHRydWUsIHN0cmljdDogdHJ1ZSAqL1xuXG4oZnVuY3Rpb24gKHdpbmRvdywgZmFjdG9yeSkge1xuICAvLyB1bml2ZXJzYWwgbW9kdWxlIGRlZmluaXRpb25cbiAgLypqc2hpbnQgc3RyaWN0OiBmYWxzZSAqLyAvKmdsb2JhbHMgZGVmaW5lLCBtb2R1bGUsIHJlcXVpcmUgKi9cblxuICBpZiAodHlwZW9mIGRlZmluZSA9PSAnZnVuY3Rpb24nICYmIGRlZmluZS5hbWQpIHtcbiAgICAvLyBBTURcbiAgICBkZWZpbmUoJ2Zpenp5LXVpLXV0aWxzL3V0aWxzJywgWydkZXNhbmRyby1tYXRjaGVzLXNlbGVjdG9yL21hdGNoZXMtc2VsZWN0b3InXSwgZnVuY3Rpb24gKG1hdGNoZXNTZWxlY3Rvcikge1xuICAgICAgcmV0dXJuIGZhY3Rvcnkod2luZG93LCBtYXRjaGVzU2VsZWN0b3IpO1xuICAgIH0pO1xuICB9IGVsc2UgaWYgKCh0eXBlb2YgbW9kdWxlID09PSBcInVuZGVmaW5lZFwiID8gXCJ1bmRlZmluZWRcIiA6IF90eXBlb2YobW9kdWxlKSkgPT0gJ29iamVjdCcgJiYgbW9kdWxlLmV4cG9ydHMpIHtcbiAgICAvLyBDb21tb25KU1xuICAgIG1vZHVsZS5leHBvcnRzID0gZmFjdG9yeSh3aW5kb3csIHJlcXVpcmUoJ2Rlc2FuZHJvLW1hdGNoZXMtc2VsZWN0b3InKSk7XG4gIH0gZWxzZSB7XG4gICAgLy8gYnJvd3NlciBnbG9iYWxcbiAgICB3aW5kb3cuZml6enlVSVV0aWxzID0gZmFjdG9yeSh3aW5kb3csIHdpbmRvdy5tYXRjaGVzU2VsZWN0b3IpO1xuICB9XG59KSh3aW5kb3csIGZ1bmN0aW9uIGZhY3Rvcnkod2luZG93LCBtYXRjaGVzU2VsZWN0b3IpIHtcbiAgdmFyIHV0aWxzID0ge307XG5cbiAgLy8gLS0tLS0gZXh0ZW5kIC0tLS0tIC8vXG5cbiAgLy8gZXh0ZW5kcyBvYmplY3RzXG4gIHV0aWxzLmV4dGVuZCA9IGZ1bmN0aW9uIChhLCBiKSB7XG4gICAgZm9yICh2YXIgcHJvcCBpbiBiKSB7XG4gICAgICBhW3Byb3BdID0gYltwcm9wXTtcbiAgICB9XG4gICAgcmV0dXJuIGE7XG4gIH07XG5cbiAgLy8gLS0tLS0gbW9kdWxvIC0tLS0tIC8vXG5cbiAgdXRpbHMubW9kdWxvID0gZnVuY3Rpb24gKG51bSwgZGl2KSB7XG4gICAgcmV0dXJuIChudW0gJSBkaXYgKyBkaXYpICUgZGl2O1xuICB9O1xuXG4gIC8vIC0tLS0tIG1ha2VBcnJheSAtLS0tLSAvL1xuXG4gIHZhciBhcnJheVNsaWNlID0gQXJyYXkucHJvdG90eXBlLnNsaWNlO1xuXG4gIC8vIHR1cm4gZWxlbWVudCBvciBub2RlTGlzdCBpbnRvIGFuIGFycmF5XG4gIHV0aWxzLm1ha2VBcnJheSA9IGZ1bmN0aW9uIChvYmopIHtcbiAgICBpZiAoQXJyYXkuaXNBcnJheShvYmopKSB7XG4gICAgICAvLyB1c2Ugb2JqZWN0IGlmIGFscmVhZHkgYW4gYXJyYXlcbiAgICAgIHJldHVybiBvYmo7XG4gICAgfVxuICAgIC8vIHJldHVybiBlbXB0eSBhcnJheSBpZiB1bmRlZmluZWQgb3IgbnVsbC4gIzZcbiAgICBpZiAob2JqID09PSBudWxsIHx8IG9iaiA9PT0gdW5kZWZpbmVkKSB7XG4gICAgICByZXR1cm4gW107XG4gICAgfVxuICAgIHZhciBpc0FycmF5TGlrZSA9IF90eXBlb2Yob2JqKSA9PSAnb2JqZWN0JyAmJiB0eXBlb2Ygb2JqLmxlbmd0aCA9PSAnbnVtYmVyJztcbiAgICBpZiAoaXNBcnJheUxpa2UpIHtcbiAgICAgIC8vIGNvbnZlcnQgbm9kZUxpc3QgdG8gYXJyYXlcbiAgICAgIHJldHVybiBhcnJheVNsaWNlLmNhbGwob2JqKTtcbiAgICB9XG5cbiAgICAvLyBhcnJheSBvZiBzaW5nbGUgaW5kZXhcbiAgICByZXR1cm4gW29ial07XG4gIH07XG5cbiAgLy8gLS0tLS0gcmVtb3ZlRnJvbSAtLS0tLSAvL1xuXG4gIHV0aWxzLnJlbW92ZUZyb20gPSBmdW5jdGlvbiAoYXJ5LCBvYmopIHtcbiAgICB2YXIgaW5kZXggPSBhcnkuaW5kZXhPZihvYmopO1xuICAgIGlmIChpbmRleCAhPSAtMSkge1xuICAgICAgYXJ5LnNwbGljZShpbmRleCwgMSk7XG4gICAgfVxuICB9O1xuXG4gIC8vIC0tLS0tIGdldFBhcmVudCAtLS0tLSAvL1xuXG4gIHV0aWxzLmdldFBhcmVudCA9IGZ1bmN0aW9uIChlbGVtLCBzZWxlY3Rvcikge1xuICAgIHdoaWxlIChlbGVtLnBhcmVudE5vZGUgJiYgZWxlbSAhPSBkb2N1bWVudC5ib2R5KSB7XG4gICAgICBlbGVtID0gZWxlbS5wYXJlbnROb2RlO1xuICAgICAgaWYgKG1hdGNoZXNTZWxlY3RvcihlbGVtLCBzZWxlY3RvcikpIHtcbiAgICAgICAgcmV0dXJuIGVsZW07XG4gICAgICB9XG4gICAgfVxuICB9O1xuXG4gIC8vIC0tLS0tIGdldFF1ZXJ5RWxlbWVudCAtLS0tLSAvL1xuXG4gIC8vIHVzZSBlbGVtZW50IGFzIHNlbGVjdG9yIHN0cmluZ1xuICB1dGlscy5nZXRRdWVyeUVsZW1lbnQgPSBmdW5jdGlvbiAoZWxlbSkge1xuICAgIGlmICh0eXBlb2YgZWxlbSA9PSAnc3RyaW5nJykge1xuICAgICAgcmV0dXJuIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoZWxlbSk7XG4gICAgfVxuICAgIHJldHVybiBlbGVtO1xuICB9O1xuXG4gIC8vIC0tLS0tIGhhbmRsZUV2ZW50IC0tLS0tIC8vXG5cbiAgLy8gZW5hYmxlIC5vbnR5cGUgdG8gdHJpZ2dlciBmcm9tIC5hZGRFdmVudExpc3RlbmVyKCBlbGVtLCAndHlwZScgKVxuICB1dGlscy5oYW5kbGVFdmVudCA9IGZ1bmN0aW9uIChldmVudCkge1xuICAgIHZhciBtZXRob2QgPSAnb24nICsgZXZlbnQudHlwZTtcbiAgICBpZiAodGhpc1ttZXRob2RdKSB7XG4gICAgICB0aGlzW21ldGhvZF0oZXZlbnQpO1xuICAgIH1cbiAgfTtcblxuICAvLyAtLS0tLSBmaWx0ZXJGaW5kRWxlbWVudHMgLS0tLS0gLy9cblxuICB1dGlscy5maWx0ZXJGaW5kRWxlbWVudHMgPSBmdW5jdGlvbiAoZWxlbXMsIHNlbGVjdG9yKSB7XG4gICAgLy8gbWFrZSBhcnJheSBvZiBlbGVtc1xuICAgIGVsZW1zID0gdXRpbHMubWFrZUFycmF5KGVsZW1zKTtcbiAgICB2YXIgZmZFbGVtcyA9IFtdO1xuICAgIGVsZW1zLmZvckVhY2goZnVuY3Rpb24gKGVsZW0pIHtcbiAgICAgIC8vIGNoZWNrIHRoYXQgZWxlbSBpcyBhbiBhY3R1YWwgZWxlbWVudFxuICAgICAgaWYgKCEoZWxlbSBpbnN0YW5jZW9mIEhUTUxFbGVtZW50KSkge1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICAvLyBhZGQgZWxlbSBpZiBubyBzZWxlY3RvclxuICAgICAgaWYgKCFzZWxlY3Rvcikge1xuICAgICAgICBmZkVsZW1zLnB1c2goZWxlbSk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIC8vIGZpbHRlciAmIGZpbmQgaXRlbXMgaWYgd2UgaGF2ZSBhIHNlbGVjdG9yXG4gICAgICAvLyBmaWx0ZXJcbiAgICAgIGlmIChtYXRjaGVzU2VsZWN0b3IoZWxlbSwgc2VsZWN0b3IpKSB7XG4gICAgICAgIGZmRWxlbXMucHVzaChlbGVtKTtcbiAgICAgIH1cbiAgICAgIC8vIGZpbmQgY2hpbGRyZW5cbiAgICAgIHZhciBjaGlsZEVsZW1zID0gZWxlbS5xdWVyeVNlbGVjdG9yQWxsKHNlbGVjdG9yKTtcbiAgICAgIC8vIGNvbmNhdCBjaGlsZEVsZW1zIHRvIGZpbHRlckZvdW5kIGFycmF5XG4gICAgICBmb3IgKHZhciBpID0gMDsgaSA8IGNoaWxkRWxlbXMubGVuZ3RoOyBpKyspIHtcbiAgICAgICAgZmZFbGVtcy5wdXNoKGNoaWxkRWxlbXNbaV0pO1xuICAgICAgfVxuICAgIH0pO1xuICAgIHJldHVybiBmZkVsZW1zO1xuICB9O1xuXG4gIC8vIC0tLS0tIGRlYm91bmNlTWV0aG9kIC0tLS0tIC8vXG5cbiAgdXRpbHMuZGVib3VuY2VNZXRob2QgPSBmdW5jdGlvbiAoX2NsYXNzLCBtZXRob2ROYW1lLCB0aHJlc2hvbGQpIHtcbiAgICB0aHJlc2hvbGQgPSB0aHJlc2hvbGQgfHwgMTAwO1xuICAgIC8vIG9yaWdpbmFsIG1ldGhvZFxuICAgIHZhciBtZXRob2QgPSBfY2xhc3MucHJvdG90eXBlW21ldGhvZE5hbWVdO1xuICAgIHZhciB0aW1lb3V0TmFtZSA9IG1ldGhvZE5hbWUgKyAnVGltZW91dCc7XG4gICAgX2NsYXNzLnByb3RvdHlwZVttZXRob2ROYW1lXSA9IGZ1bmN0aW9uICgpIHtcbiAgICAgIHZhciB0aW1lb3V0ID0gdGhpc1t0aW1lb3V0TmFtZV07XG4gICAgICBjbGVhclRpbWVvdXQodGltZW91dCk7XG4gICAgICB2YXIgYXJncyA9IGFyZ3VtZW50cztcbiAgICAgIHZhciBfdGhpcyA9IHRoaXM7XG4gICAgICB0aGlzW3RpbWVvdXROYW1lXSA9IHNldFRpbWVvdXQoZnVuY3Rpb24gKCkge1xuICAgICAgICBtZXRob2QuYXBwbHkoX3RoaXMsIGFyZ3MpO1xuICAgICAgICBkZWxldGUgX3RoaXNbdGltZW91dE5hbWVdO1xuICAgICAgfSwgdGhyZXNob2xkKTtcbiAgICB9O1xuICB9O1xuXG4gIC8vIC0tLS0tIGRvY1JlYWR5IC0tLS0tIC8vXG5cbiAgdXRpbHMuZG9jUmVhZHkgPSBmdW5jdGlvbiAoY2FsbGJhY2spIHtcbiAgICB2YXIgcmVhZHlTdGF0ZSA9IGRvY3VtZW50LnJlYWR5U3RhdGU7XG4gICAgaWYgKHJlYWR5U3RhdGUgPT0gJ2NvbXBsZXRlJyB8fCByZWFkeVN0YXRlID09ICdpbnRlcmFjdGl2ZScpIHtcbiAgICAgIC8vIGRvIGFzeW5jIHRvIGFsbG93IGZvciBvdGhlciBzY3JpcHRzIHRvIHJ1bi4gbWV0YWZpenp5L2ZsaWNraXR5IzQ0MVxuICAgICAgc2V0VGltZW91dChjYWxsYmFjayk7XG4gICAgfSBlbHNlIHtcbiAgICAgIGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ0RPTUNvbnRlbnRMb2FkZWQnLCBjYWxsYmFjayk7XG4gICAgfVxuICB9O1xuXG4gIC8vIC0tLS0tIGh0bWxJbml0IC0tLS0tIC8vXG5cbiAgLy8gaHR0cDovL2phbWVzcm9iZXJ0cy5uYW1lL2Jsb2cvMjAxMC8wMi8yMi9zdHJpbmctZnVuY3Rpb25zLWZvci1qYXZhc2NyaXB0LXRyaW0tdG8tY2FtZWwtY2FzZS10by1kYXNoZWQtYW5kLXRvLXVuZGVyc2NvcmUvXG4gIHV0aWxzLnRvRGFzaGVkID0gZnVuY3Rpb24gKHN0cikge1xuICAgIHJldHVybiBzdHIucmVwbGFjZSgvKC4pKFtBLVpdKS9nLCBmdW5jdGlvbiAobWF0Y2gsICQxLCAkMikge1xuICAgICAgcmV0dXJuICQxICsgJy0nICsgJDI7XG4gICAgfSkudG9Mb3dlckNhc2UoKTtcbiAgfTtcbiAgdmFyIGNvbnNvbGUgPSB3aW5kb3cuY29uc29sZTtcbiAgLyoqXG4gICAqIGFsbG93IHVzZXIgdG8gaW5pdGlhbGl6ZSBjbGFzc2VzIHZpYSBbZGF0YS1uYW1lc3BhY2VdIG9yIC5qcy1uYW1lc3BhY2UgY2xhc3NcbiAgICogaHRtbEluaXQoIFdpZGdldCwgJ3dpZGdldE5hbWUnIClcbiAgICogb3B0aW9ucyBhcmUgcGFyc2VkIGZyb20gZGF0YS1uYW1lc3BhY2Utb3B0aW9uc1xuICAgKi9cbiAgdXRpbHMuaHRtbEluaXQgPSBmdW5jdGlvbiAoV2lkZ2V0Q2xhc3MsIG5hbWVzcGFjZSkge1xuICAgIHV0aWxzLmRvY1JlYWR5KGZ1bmN0aW9uICgpIHtcbiAgICAgIHZhciBkYXNoZWROYW1lc3BhY2UgPSB1dGlscy50b0Rhc2hlZChuYW1lc3BhY2UpO1xuICAgICAgdmFyIGRhdGFBdHRyID0gJ2RhdGEtJyArIGRhc2hlZE5hbWVzcGFjZTtcbiAgICAgIHZhciBkYXRhQXR0ckVsZW1zID0gZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbCgnWycgKyBkYXRhQXR0ciArICddJyk7XG4gICAgICB2YXIganNEYXNoRWxlbXMgPSBkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsKCcuanMtJyArIGRhc2hlZE5hbWVzcGFjZSk7XG4gICAgICB2YXIgZWxlbXMgPSB1dGlscy5tYWtlQXJyYXkoZGF0YUF0dHJFbGVtcykuY29uY2F0KHV0aWxzLm1ha2VBcnJheShqc0Rhc2hFbGVtcykpO1xuICAgICAgdmFyIGRhdGFPcHRpb25zQXR0ciA9IGRhdGFBdHRyICsgJy1vcHRpb25zJztcbiAgICAgIHZhciBqUXVlcnkgPSB3aW5kb3cualF1ZXJ5O1xuICAgICAgZWxlbXMuZm9yRWFjaChmdW5jdGlvbiAoZWxlbSkge1xuICAgICAgICB2YXIgYXR0ciA9IGVsZW0uZ2V0QXR0cmlidXRlKGRhdGFBdHRyKSB8fCBlbGVtLmdldEF0dHJpYnV0ZShkYXRhT3B0aW9uc0F0dHIpO1xuICAgICAgICB2YXIgb3B0aW9ucztcbiAgICAgICAgdHJ5IHtcbiAgICAgICAgICBvcHRpb25zID0gYXR0ciAmJiBKU09OLnBhcnNlKGF0dHIpO1xuICAgICAgICB9IGNhdGNoIChlcnJvcikge1xuICAgICAgICAgIC8vIGxvZyBlcnJvciwgZG8gbm90IGluaXRpYWxpemVcbiAgICAgICAgICBpZiAoY29uc29sZSkge1xuICAgICAgICAgICAgY29uc29sZS5lcnJvcignRXJyb3IgcGFyc2luZyAnICsgZGF0YUF0dHIgKyAnIG9uICcgKyBlbGVtLmNsYXNzTmFtZSArICc6ICcgKyBlcnJvcik7XG4gICAgICAgICAgfVxuICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuICAgICAgICAvLyBpbml0aWFsaXplXG4gICAgICAgIHZhciBpbnN0YW5jZSA9IG5ldyBXaWRnZXRDbGFzcyhlbGVtLCBvcHRpb25zKTtcbiAgICAgICAgLy8gbWFrZSBhdmFpbGFibGUgdmlhICQoKS5kYXRhKCduYW1lc3BhY2UnKVxuICAgICAgICBpZiAoalF1ZXJ5KSB7XG4gICAgICAgICAgalF1ZXJ5LmRhdGEoZWxlbSwgbmFtZXNwYWNlLCBpbnN0YW5jZSk7XG4gICAgICAgIH1cbiAgICAgIH0pO1xuICAgIH0pO1xuICB9O1xuXG4gIC8vIC0tLS0tICAtLS0tLSAvL1xuXG4gIHJldHVybiB1dGlscztcbn0pO1xuXG4vLyBGbGlja2l0eS5DZWxsXG4oZnVuY3Rpb24gKHdpbmRvdywgZmFjdG9yeSkge1xuICAvLyB1bml2ZXJzYWwgbW9kdWxlIGRlZmluaXRpb25cbiAgaWYgKHR5cGVvZiBkZWZpbmUgPT0gJ2Z1bmN0aW9uJyAmJiBkZWZpbmUuYW1kKSB7XG4gICAgLy8gQU1EXG4gICAgZGVmaW5lKCdmbGlja2l0eS9qcy9jZWxsJywgWydnZXQtc2l6ZS9nZXQtc2l6ZSddLCBmdW5jdGlvbiAoZ2V0U2l6ZSkge1xuICAgICAgcmV0dXJuIGZhY3Rvcnkod2luZG93LCBnZXRTaXplKTtcbiAgICB9KTtcbiAgfSBlbHNlIGlmICgodHlwZW9mIG1vZHVsZSA9PT0gXCJ1bmRlZmluZWRcIiA/IFwidW5kZWZpbmVkXCIgOiBfdHlwZW9mKG1vZHVsZSkpID09ICdvYmplY3QnICYmIG1vZHVsZS5leHBvcnRzKSB7XG4gICAgLy8gQ29tbW9uSlNcbiAgICBtb2R1bGUuZXhwb3J0cyA9IGZhY3Rvcnkod2luZG93LCByZXF1aXJlKCdnZXQtc2l6ZScpKTtcbiAgfSBlbHNlIHtcbiAgICAvLyBicm93c2VyIGdsb2JhbFxuICAgIHdpbmRvdy5GbGlja2l0eSA9IHdpbmRvdy5GbGlja2l0eSB8fCB7fTtcbiAgICB3aW5kb3cuRmxpY2tpdHkuQ2VsbCA9IGZhY3Rvcnkod2luZG93LCB3aW5kb3cuZ2V0U2l6ZSk7XG4gIH1cbn0pKHdpbmRvdywgZnVuY3Rpb24gZmFjdG9yeSh3aW5kb3csIGdldFNpemUpIHtcbiAgZnVuY3Rpb24gQ2VsbChlbGVtLCBwYXJlbnQpIHtcbiAgICB0aGlzLmVsZW1lbnQgPSBlbGVtO1xuICAgIHRoaXMucGFyZW50ID0gcGFyZW50O1xuICAgIHRoaXMuY3JlYXRlKCk7XG4gIH1cbiAgdmFyIHByb3RvID0gQ2VsbC5wcm90b3R5cGU7XG4gIHByb3RvLmNyZWF0ZSA9IGZ1bmN0aW9uICgpIHtcbiAgICB0aGlzLmVsZW1lbnQuc3R5bGUucG9zaXRpb24gPSAnYWJzb2x1dGUnO1xuICAgIHRoaXMuZWxlbWVudC5zZXRBdHRyaWJ1dGUoJ2FyaWEtaGlkZGVuJywgJ3RydWUnKTtcbiAgICB0aGlzLnggPSAwO1xuICAgIHRoaXMuc2hpZnQgPSAwO1xuICAgIHRoaXMuZWxlbWVudC5zdHlsZVt0aGlzLnBhcmVudC5vcmlnaW5TaWRlXSA9IDA7XG4gIH07XG4gIHByb3RvLmRlc3Ryb3kgPSBmdW5jdGlvbiAoKSB7XG4gICAgLy8gcmVzZXQgc3R5bGVcbiAgICB0aGlzLnVuc2VsZWN0KCk7XG4gICAgdGhpcy5lbGVtZW50LnN0eWxlLnBvc2l0aW9uID0gJyc7XG4gICAgdmFyIHNpZGUgPSB0aGlzLnBhcmVudC5vcmlnaW5TaWRlO1xuICAgIHRoaXMuZWxlbWVudC5zdHlsZVtzaWRlXSA9ICcnO1xuICAgIHRoaXMuZWxlbWVudC5zdHlsZS50cmFuc2Zvcm0gPSAnJztcbiAgICB0aGlzLmVsZW1lbnQucmVtb3ZlQXR0cmlidXRlKCdhcmlhLWhpZGRlbicpO1xuICB9O1xuICBwcm90by5nZXRTaXplID0gZnVuY3Rpb24gKCkge1xuICAgIHRoaXMuc2l6ZSA9IGdldFNpemUodGhpcy5lbGVtZW50KTtcbiAgfTtcbiAgcHJvdG8uc2V0UG9zaXRpb24gPSBmdW5jdGlvbiAoeCkge1xuICAgIHRoaXMueCA9IHg7XG4gICAgdGhpcy51cGRhdGVUYXJnZXQoKTtcbiAgICB0aGlzLnJlbmRlclBvc2l0aW9uKHgpO1xuICB9O1xuXG4gIC8vIHNldERlZmF1bHRUYXJnZXQgdjEgbWV0aG9kLCBiYWNrd2FyZHMgY29tcGF0aWJpbGl0eSwgcmVtb3ZlIGluIHYzXG4gIHByb3RvLnVwZGF0ZVRhcmdldCA9IHByb3RvLnNldERlZmF1bHRUYXJnZXQgPSBmdW5jdGlvbiAoKSB7XG4gICAgdmFyIG1hcmdpblByb3BlcnR5ID0gdGhpcy5wYXJlbnQub3JpZ2luU2lkZSA9PSAnbGVmdCcgPyAnbWFyZ2luTGVmdCcgOiAnbWFyZ2luUmlnaHQnO1xuICAgIHRoaXMudGFyZ2V0ID0gdGhpcy54ICsgdGhpcy5zaXplW21hcmdpblByb3BlcnR5XSArIHRoaXMuc2l6ZS53aWR0aCAqIHRoaXMucGFyZW50LmNlbGxBbGlnbjtcbiAgfTtcbiAgcHJvdG8ucmVuZGVyUG9zaXRpb24gPSBmdW5jdGlvbiAoeCkge1xuICAgIC8vIHJlbmRlciBwb3NpdGlvbiBvZiBjZWxsIHdpdGggaW4gc2xpZGVyXG4gICAgdmFyIHNpZGVPZmZzZXQgPSB0aGlzLnBhcmVudC5vcmlnaW5TaWRlID09PSAnbGVmdCcgPyAxIDogLTE7XG4gICAgdmFyIGFkanVzdGVkWCA9IHRoaXMucGFyZW50Lm9wdGlvbnMucGVyY2VudFBvc2l0aW9uID8geCAqIHNpZGVPZmZzZXQgKiAodGhpcy5wYXJlbnQuc2l6ZS5pbm5lcldpZHRoIC8gdGhpcy5zaXplLndpZHRoKSA6IHggKiBzaWRlT2Zmc2V0O1xuICAgIHRoaXMuZWxlbWVudC5zdHlsZS50cmFuc2Zvcm0gPSAndHJhbnNsYXRlWCgnICsgdGhpcy5wYXJlbnQuZ2V0UG9zaXRpb25WYWx1ZShhZGp1c3RlZFgpICsgJyknO1xuICB9O1xuICBwcm90by5zZWxlY3QgPSBmdW5jdGlvbiAoKSB7XG4gICAgdGhpcy5lbGVtZW50LmNsYXNzTGlzdC5hZGQoJ2lzLXNlbGVjdGVkJyk7XG4gICAgdGhpcy5lbGVtZW50LnJlbW92ZUF0dHJpYnV0ZSgnYXJpYS1oaWRkZW4nKTtcbiAgfTtcbiAgcHJvdG8udW5zZWxlY3QgPSBmdW5jdGlvbiAoKSB7XG4gICAgdGhpcy5lbGVtZW50LmNsYXNzTGlzdC5yZW1vdmUoJ2lzLXNlbGVjdGVkJyk7XG4gICAgdGhpcy5lbGVtZW50LnNldEF0dHJpYnV0ZSgnYXJpYS1oaWRkZW4nLCAndHJ1ZScpO1xuICB9O1xuXG4gIC8qKlxuICAgKiBAcGFyYW0ge0ludGVnZXJ9IHNoaWZ0IC0gMCwgMSwgb3IgLTFcbiAgICovXG4gIHByb3RvLndyYXBTaGlmdCA9IGZ1bmN0aW9uIChzaGlmdCkge1xuICAgIHRoaXMuc2hpZnQgPSBzaGlmdDtcbiAgICB0aGlzLnJlbmRlclBvc2l0aW9uKHRoaXMueCArIHRoaXMucGFyZW50LnNsaWRlYWJsZVdpZHRoICogc2hpZnQpO1xuICB9O1xuICBwcm90by5yZW1vdmUgPSBmdW5jdGlvbiAoKSB7XG4gICAgdGhpcy5lbGVtZW50LnBhcmVudE5vZGUucmVtb3ZlQ2hpbGQodGhpcy5lbGVtZW50KTtcbiAgfTtcbiAgcmV0dXJuIENlbGw7XG59KTtcblxuLy8gc2xpZGVcbihmdW5jdGlvbiAod2luZG93LCBmYWN0b3J5KSB7XG4gIC8vIHVuaXZlcnNhbCBtb2R1bGUgZGVmaW5pdGlvblxuICBpZiAodHlwZW9mIGRlZmluZSA9PSAnZnVuY3Rpb24nICYmIGRlZmluZS5hbWQpIHtcbiAgICAvLyBBTURcbiAgICBkZWZpbmUoJ2ZsaWNraXR5L2pzL3NsaWRlJywgZmFjdG9yeSk7XG4gIH0gZWxzZSBpZiAoKHR5cGVvZiBtb2R1bGUgPT09IFwidW5kZWZpbmVkXCIgPyBcInVuZGVmaW5lZFwiIDogX3R5cGVvZihtb2R1bGUpKSA9PSAnb2JqZWN0JyAmJiBtb2R1bGUuZXhwb3J0cykge1xuICAgIC8vIENvbW1vbkpTXG4gICAgbW9kdWxlLmV4cG9ydHMgPSBmYWN0b3J5KCk7XG4gIH0gZWxzZSB7XG4gICAgLy8gYnJvd3NlciBnbG9iYWxcbiAgICB3aW5kb3cuRmxpY2tpdHkgPSB3aW5kb3cuRmxpY2tpdHkgfHwge307XG4gICAgd2luZG93LkZsaWNraXR5LlNsaWRlID0gZmFjdG9yeSgpO1xuICB9XG59KSh3aW5kb3csIGZ1bmN0aW9uIGZhY3RvcnkoKSB7XG4gICd1c2Ugc3RyaWN0JztcblxuICBmdW5jdGlvbiBTbGlkZShwYXJlbnQpIHtcbiAgICB0aGlzLnBhcmVudCA9IHBhcmVudDtcbiAgICB0aGlzLmlzT3JpZ2luTGVmdCA9IHBhcmVudC5vcmlnaW5TaWRlID09ICdsZWZ0JztcbiAgICB0aGlzLmNlbGxzID0gW107XG4gICAgdGhpcy5vdXRlcldpZHRoID0gMDtcbiAgICB0aGlzLmhlaWdodCA9IDA7XG4gIH1cbiAgdmFyIHByb3RvID0gU2xpZGUucHJvdG90eXBlO1xuICBwcm90by5hZGRDZWxsID0gZnVuY3Rpb24gKGNlbGwpIHtcbiAgICB0aGlzLmNlbGxzLnB1c2goY2VsbCk7XG4gICAgdGhpcy5vdXRlcldpZHRoICs9IGNlbGwuc2l6ZS5vdXRlcldpZHRoO1xuICAgIHRoaXMuaGVpZ2h0ID0gTWF0aC5tYXgoY2VsbC5zaXplLm91dGVySGVpZ2h0LCB0aGlzLmhlaWdodCk7XG4gICAgLy8gZmlyc3QgY2VsbCBzdHVmZlxuICAgIGlmICh0aGlzLmNlbGxzLmxlbmd0aCA9PSAxKSB7XG4gICAgICB0aGlzLnggPSBjZWxsLng7IC8vIHggY29tZXMgZnJvbSBmaXJzdCBjZWxsXG4gICAgICB2YXIgYmVnaW5NYXJnaW4gPSB0aGlzLmlzT3JpZ2luTGVmdCA/ICdtYXJnaW5MZWZ0JyA6ICdtYXJnaW5SaWdodCc7XG4gICAgICB0aGlzLmZpcnN0TWFyZ2luID0gY2VsbC5zaXplW2JlZ2luTWFyZ2luXTtcbiAgICB9XG4gIH07XG4gIHByb3RvLnVwZGF0ZVRhcmdldCA9IGZ1bmN0aW9uICgpIHtcbiAgICB2YXIgZW5kTWFyZ2luID0gdGhpcy5pc09yaWdpbkxlZnQgPyAnbWFyZ2luUmlnaHQnIDogJ21hcmdpbkxlZnQnO1xuICAgIHZhciBsYXN0Q2VsbCA9IHRoaXMuZ2V0TGFzdENlbGwoKTtcbiAgICB2YXIgbGFzdE1hcmdpbiA9IGxhc3RDZWxsID8gbGFzdENlbGwuc2l6ZVtlbmRNYXJnaW5dIDogMDtcbiAgICB2YXIgc2xpZGVXaWR0aCA9IHRoaXMub3V0ZXJXaWR0aCAtICh0aGlzLmZpcnN0TWFyZ2luICsgbGFzdE1hcmdpbik7XG4gICAgdGhpcy50YXJnZXQgPSB0aGlzLnggKyB0aGlzLmZpcnN0TWFyZ2luICsgc2xpZGVXaWR0aCAqIHRoaXMucGFyZW50LmNlbGxBbGlnbjtcbiAgfTtcbiAgcHJvdG8uZ2V0TGFzdENlbGwgPSBmdW5jdGlvbiAoKSB7XG4gICAgcmV0dXJuIHRoaXMuY2VsbHNbdGhpcy5jZWxscy5sZW5ndGggLSAxXTtcbiAgfTtcbiAgcHJvdG8uc2VsZWN0ID0gZnVuY3Rpb24gKCkge1xuICAgIHRoaXMuY2VsbHMuZm9yRWFjaChmdW5jdGlvbiAoY2VsbCkge1xuICAgICAgY2VsbC5zZWxlY3QoKTtcbiAgICB9KTtcbiAgfTtcbiAgcHJvdG8udW5zZWxlY3QgPSBmdW5jdGlvbiAoKSB7XG4gICAgdGhpcy5jZWxscy5mb3JFYWNoKGZ1bmN0aW9uIChjZWxsKSB7XG4gICAgICBjZWxsLnVuc2VsZWN0KCk7XG4gICAgfSk7XG4gIH07XG4gIHByb3RvLmdldENlbGxFbGVtZW50cyA9IGZ1bmN0aW9uICgpIHtcbiAgICByZXR1cm4gdGhpcy5jZWxscy5tYXAoZnVuY3Rpb24gKGNlbGwpIHtcbiAgICAgIHJldHVybiBjZWxsLmVsZW1lbnQ7XG4gICAgfSk7XG4gIH07XG4gIHJldHVybiBTbGlkZTtcbn0pO1xuXG4vLyBhbmltYXRlXG4oZnVuY3Rpb24gKHdpbmRvdywgZmFjdG9yeSkge1xuICAvLyB1bml2ZXJzYWwgbW9kdWxlIGRlZmluaXRpb25cbiAgaWYgKHR5cGVvZiBkZWZpbmUgPT0gJ2Z1bmN0aW9uJyAmJiBkZWZpbmUuYW1kKSB7XG4gICAgLy8gQU1EXG4gICAgZGVmaW5lKCdmbGlja2l0eS9qcy9hbmltYXRlJywgWydmaXp6eS11aS11dGlscy91dGlscyddLCBmdW5jdGlvbiAodXRpbHMpIHtcbiAgICAgIHJldHVybiBmYWN0b3J5KHdpbmRvdywgdXRpbHMpO1xuICAgIH0pO1xuICB9IGVsc2UgaWYgKCh0eXBlb2YgbW9kdWxlID09PSBcInVuZGVmaW5lZFwiID8gXCJ1bmRlZmluZWRcIiA6IF90eXBlb2YobW9kdWxlKSkgPT0gJ29iamVjdCcgJiYgbW9kdWxlLmV4cG9ydHMpIHtcbiAgICAvLyBDb21tb25KU1xuICAgIG1vZHVsZS5leHBvcnRzID0gZmFjdG9yeSh3aW5kb3csIHJlcXVpcmUoJ2Zpenp5LXVpLXV0aWxzJykpO1xuICB9IGVsc2Uge1xuICAgIC8vIGJyb3dzZXIgZ2xvYmFsXG4gICAgd2luZG93LkZsaWNraXR5ID0gd2luZG93LkZsaWNraXR5IHx8IHt9O1xuICAgIHdpbmRvdy5GbGlja2l0eS5hbmltYXRlUHJvdG90eXBlID0gZmFjdG9yeSh3aW5kb3csIHdpbmRvdy5maXp6eVVJVXRpbHMpO1xuICB9XG59KSh3aW5kb3csIGZ1bmN0aW9uIGZhY3Rvcnkod2luZG93LCB1dGlscykge1xuICAvLyAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLSBhbmltYXRlIC0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tIC8vXG5cbiAgdmFyIHByb3RvID0ge307XG4gIHByb3RvLnN0YXJ0QW5pbWF0aW9uID0gZnVuY3Rpb24gKCkge1xuICAgIGlmICh0aGlzLmlzQW5pbWF0aW5nKSB7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHRoaXMuaXNBbmltYXRpbmcgPSB0cnVlO1xuICAgIHRoaXMucmVzdGluZ0ZyYW1lcyA9IDA7XG4gICAgdGhpcy5hbmltYXRlKCk7XG4gIH07XG4gIHByb3RvLmFuaW1hdGUgPSBmdW5jdGlvbiAoKSB7XG4gICAgdGhpcy5hcHBseURyYWdGb3JjZSgpO1xuICAgIHRoaXMuYXBwbHlTZWxlY3RlZEF0dHJhY3Rpb24oKTtcbiAgICB2YXIgcHJldmlvdXNYID0gdGhpcy54O1xuICAgIHRoaXMuaW50ZWdyYXRlUGh5c2ljcygpO1xuICAgIHRoaXMucG9zaXRpb25TbGlkZXIoKTtcbiAgICB0aGlzLnNldHRsZShwcmV2aW91c1gpO1xuICAgIC8vIGFuaW1hdGUgbmV4dCBmcmFtZVxuICAgIGlmICh0aGlzLmlzQW5pbWF0aW5nKSB7XG4gICAgICB2YXIgX3RoaXMgPSB0aGlzO1xuICAgICAgcmVxdWVzdEFuaW1hdGlvbkZyYW1lKGZ1bmN0aW9uIGFuaW1hdGVGcmFtZSgpIHtcbiAgICAgICAgX3RoaXMuYW5pbWF0ZSgpO1xuICAgICAgfSk7XG4gICAgfVxuICB9O1xuICBwcm90by5wb3NpdGlvblNsaWRlciA9IGZ1bmN0aW9uICgpIHtcbiAgICB2YXIgeCA9IHRoaXMueDtcbiAgICAvLyB3cmFwIHBvc2l0aW9uIGFyb3VuZFxuICAgIGlmICh0aGlzLm9wdGlvbnMud3JhcEFyb3VuZCAmJiB0aGlzLmNlbGxzLmxlbmd0aCA+IDEpIHtcbiAgICAgIHggPSB1dGlscy5tb2R1bG8oeCwgdGhpcy5zbGlkZWFibGVXaWR0aCk7XG4gICAgICB4IC09IHRoaXMuc2xpZGVhYmxlV2lkdGg7XG4gICAgICB0aGlzLnNoaWZ0V3JhcENlbGxzKHgpO1xuICAgIH1cbiAgICB0aGlzLnNldFRyYW5zbGF0ZVgoeCwgdGhpcy5pc0FuaW1hdGluZyk7XG4gICAgdGhpcy5kaXNwYXRjaFNjcm9sbEV2ZW50KCk7XG4gIH07XG4gIHByb3RvLnNldFRyYW5zbGF0ZVggPSBmdW5jdGlvbiAoeCwgaXMzZCkge1xuICAgIHggKz0gdGhpcy5jdXJzb3JQb3NpdGlvbjtcbiAgICAvLyByZXZlcnNlIGlmIHJpZ2h0LXRvLWxlZnQgYW5kIHVzaW5nIHRyYW5zZm9ybVxuICAgIHggPSB0aGlzLm9wdGlvbnMucmlnaHRUb0xlZnQgPyAteCA6IHg7XG4gICAgdmFyIHRyYW5zbGF0ZVggPSB0aGlzLmdldFBvc2l0aW9uVmFsdWUoeCk7XG4gICAgLy8gdXNlIDNEIHRyYW5zZm9ybXMgZm9yIGhhcmR3YXJlIGFjY2VsZXJhdGlvbiBvbiBpT1NcbiAgICAvLyBidXQgdXNlIDJEIHdoZW4gc2V0dGxlZCwgZm9yIGJldHRlciBmb250LXJlbmRlcmluZ1xuICAgIHRoaXMuc2xpZGVyLnN0eWxlLnRyYW5zZm9ybSA9IGlzM2QgPyAndHJhbnNsYXRlM2QoJyArIHRyYW5zbGF0ZVggKyAnLDAsMCknIDogJ3RyYW5zbGF0ZVgoJyArIHRyYW5zbGF0ZVggKyAnKSc7XG4gIH07XG4gIHByb3RvLmRpc3BhdGNoU2Nyb2xsRXZlbnQgPSBmdW5jdGlvbiAoKSB7XG4gICAgdmFyIGZpcnN0U2xpZGUgPSB0aGlzLnNsaWRlc1swXTtcbiAgICBpZiAoIWZpcnN0U2xpZGUpIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgdmFyIHBvc2l0aW9uWCA9IC10aGlzLnggLSBmaXJzdFNsaWRlLnRhcmdldDtcbiAgICB2YXIgcHJvZ3Jlc3MgPSBwb3NpdGlvblggLyB0aGlzLnNsaWRlc1dpZHRoO1xuICAgIHRoaXMuZGlzcGF0Y2hFdmVudCgnc2Nyb2xsJywgbnVsbCwgW3Byb2dyZXNzLCBwb3NpdGlvblhdKTtcbiAgfTtcbiAgcHJvdG8ucG9zaXRpb25TbGlkZXJBdFNlbGVjdGVkID0gZnVuY3Rpb24gKCkge1xuICAgIGlmICghdGhpcy5jZWxscy5sZW5ndGgpIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgdGhpcy54ID0gLXRoaXMuc2VsZWN0ZWRTbGlkZS50YXJnZXQ7XG4gICAgdGhpcy52ZWxvY2l0eSA9IDA7IC8vIHN0b3Agd29iYmxlXG4gICAgdGhpcy5wb3NpdGlvblNsaWRlcigpO1xuICB9O1xuICBwcm90by5nZXRQb3NpdGlvblZhbHVlID0gZnVuY3Rpb24gKHBvc2l0aW9uKSB7XG4gICAgaWYgKHRoaXMub3B0aW9ucy5wZXJjZW50UG9zaXRpb24pIHtcbiAgICAgIC8vIHBlcmNlbnQgcG9zaXRpb24sIHJvdW5kIHRvIDIgZGlnaXRzLCBsaWtlIDEyLjM0JVxuICAgICAgcmV0dXJuIE1hdGgucm91bmQocG9zaXRpb24gLyB0aGlzLnNpemUuaW5uZXJXaWR0aCAqIDEwMDAwKSAqIDAuMDEgKyAnJSc7XG4gICAgfSBlbHNlIHtcbiAgICAgIC8vIHBpeGVsIHBvc2l0aW9uaW5nXG4gICAgICByZXR1cm4gTWF0aC5yb3VuZChwb3NpdGlvbikgKyAncHgnO1xuICAgIH1cbiAgfTtcbiAgcHJvdG8uc2V0dGxlID0gZnVuY3Rpb24gKHByZXZpb3VzWCkge1xuICAgIC8vIGtlZXAgdHJhY2sgb2YgZnJhbWVzIHdoZXJlIHggaGFzbid0IG1vdmVkXG4gICAgdmFyIGlzUmVzdGluZyA9ICF0aGlzLmlzUG9pbnRlckRvd24gJiYgTWF0aC5yb3VuZCh0aGlzLnggKiAxMDApID09IE1hdGgucm91bmQocHJldmlvdXNYICogMTAwKTtcbiAgICBpZiAoaXNSZXN0aW5nKSB7XG4gICAgICB0aGlzLnJlc3RpbmdGcmFtZXMrKztcbiAgICB9XG4gICAgLy8gc3RvcCBhbmltYXRpbmcgaWYgcmVzdGluZyBmb3IgMyBvciBtb3JlIGZyYW1lc1xuICAgIGlmICh0aGlzLnJlc3RpbmdGcmFtZXMgPiAyKSB7XG4gICAgICB0aGlzLmlzQW5pbWF0aW5nID0gZmFsc2U7XG4gICAgICBkZWxldGUgdGhpcy5pc0ZyZWVTY3JvbGxpbmc7XG4gICAgICAvLyByZW5kZXIgcG9zaXRpb24gd2l0aCB0cmFuc2xhdGVYIHdoZW4gc2V0dGxlZFxuICAgICAgdGhpcy5wb3NpdGlvblNsaWRlcigpO1xuICAgICAgdGhpcy5kaXNwYXRjaEV2ZW50KCdzZXR0bGUnLCBudWxsLCBbdGhpcy5zZWxlY3RlZEluZGV4XSk7XG4gICAgfVxuICB9O1xuICBwcm90by5zaGlmdFdyYXBDZWxscyA9IGZ1bmN0aW9uICh4KSB7XG4gICAgLy8gc2hpZnQgYmVmb3JlIGNlbGxzXG4gICAgdmFyIGJlZm9yZUdhcCA9IHRoaXMuY3Vyc29yUG9zaXRpb24gKyB4O1xuICAgIHRoaXMuX3NoaWZ0Q2VsbHModGhpcy5iZWZvcmVTaGlmdENlbGxzLCBiZWZvcmVHYXAsIC0xKTtcbiAgICAvLyBzaGlmdCBhZnRlciBjZWxsc1xuICAgIHZhciBhZnRlckdhcCA9IHRoaXMuc2l6ZS5pbm5lcldpZHRoIC0gKHggKyB0aGlzLnNsaWRlYWJsZVdpZHRoICsgdGhpcy5jdXJzb3JQb3NpdGlvbik7XG4gICAgdGhpcy5fc2hpZnRDZWxscyh0aGlzLmFmdGVyU2hpZnRDZWxscywgYWZ0ZXJHYXAsIDEpO1xuICB9O1xuICBwcm90by5fc2hpZnRDZWxscyA9IGZ1bmN0aW9uIChjZWxscywgZ2FwLCBzaGlmdCkge1xuICAgIGZvciAodmFyIGkgPSAwOyBpIDwgY2VsbHMubGVuZ3RoOyBpKyspIHtcbiAgICAgIHZhciBjZWxsID0gY2VsbHNbaV07XG4gICAgICB2YXIgY2VsbFNoaWZ0ID0gZ2FwID4gMCA/IHNoaWZ0IDogMDtcbiAgICAgIGNlbGwud3JhcFNoaWZ0KGNlbGxTaGlmdCk7XG4gICAgICBnYXAgLT0gY2VsbC5zaXplLm91dGVyV2lkdGg7XG4gICAgfVxuICB9O1xuICBwcm90by5fdW5zaGlmdENlbGxzID0gZnVuY3Rpb24gKGNlbGxzKSB7XG4gICAgaWYgKCFjZWxscyB8fCAhY2VsbHMubGVuZ3RoKSB7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGZvciAodmFyIGkgPSAwOyBpIDwgY2VsbHMubGVuZ3RoOyBpKyspIHtcbiAgICAgIGNlbGxzW2ldLndyYXBTaGlmdCgwKTtcbiAgICB9XG4gIH07XG5cbiAgLy8gLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0gcGh5c2ljcyAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLSAvL1xuXG4gIHByb3RvLmludGVncmF0ZVBoeXNpY3MgPSBmdW5jdGlvbiAoKSB7XG4gICAgdGhpcy54ICs9IHRoaXMudmVsb2NpdHk7XG4gICAgdGhpcy52ZWxvY2l0eSAqPSB0aGlzLmdldEZyaWN0aW9uRmFjdG9yKCk7XG4gIH07XG4gIHByb3RvLmFwcGx5Rm9yY2UgPSBmdW5jdGlvbiAoZm9yY2UpIHtcbiAgICB0aGlzLnZlbG9jaXR5ICs9IGZvcmNlO1xuICB9O1xuICBwcm90by5nZXRGcmljdGlvbkZhY3RvciA9IGZ1bmN0aW9uICgpIHtcbiAgICByZXR1cm4gMSAtIHRoaXMub3B0aW9uc1t0aGlzLmlzRnJlZVNjcm9sbGluZyA/ICdmcmVlU2Nyb2xsRnJpY3Rpb24nIDogJ2ZyaWN0aW9uJ107XG4gIH07XG4gIHByb3RvLmdldFJlc3RpbmdQb3NpdGlvbiA9IGZ1bmN0aW9uICgpIHtcbiAgICAvLyBteSB0aGFua3MgdG8gU3RldmVuIFdpdHRlbnMsIHdobyBzaW1wbGlmaWVkIHRoaXMgbWF0aCBncmVhdGx5XG4gICAgcmV0dXJuIHRoaXMueCArIHRoaXMudmVsb2NpdHkgLyAoMSAtIHRoaXMuZ2V0RnJpY3Rpb25GYWN0b3IoKSk7XG4gIH07XG4gIHByb3RvLmFwcGx5RHJhZ0ZvcmNlID0gZnVuY3Rpb24gKCkge1xuICAgIGlmICghdGhpcy5pc0RyYWdnYWJsZSB8fCAhdGhpcy5pc1BvaW50ZXJEb3duKSB7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIC8vIGNoYW5nZSB0aGUgcG9zaXRpb24gdG8gZHJhZyBwb3NpdGlvbiBieSBhcHBseWluZyBmb3JjZVxuICAgIHZhciBkcmFnVmVsb2NpdHkgPSB0aGlzLmRyYWdYIC0gdGhpcy54O1xuICAgIHZhciBkcmFnRm9yY2UgPSBkcmFnVmVsb2NpdHkgLSB0aGlzLnZlbG9jaXR5O1xuICAgIHRoaXMuYXBwbHlGb3JjZShkcmFnRm9yY2UpO1xuICB9O1xuICBwcm90by5hcHBseVNlbGVjdGVkQXR0cmFjdGlvbiA9IGZ1bmN0aW9uICgpIHtcbiAgICAvLyBkbyBub3QgYXR0cmFjdCBpZiBwb2ludGVyIGRvd24gb3Igbm8gc2xpZGVzXG4gICAgdmFyIGRyYWdEb3duID0gdGhpcy5pc0RyYWdnYWJsZSAmJiB0aGlzLmlzUG9pbnRlckRvd247XG4gICAgaWYgKGRyYWdEb3duIHx8IHRoaXMuaXNGcmVlU2Nyb2xsaW5nIHx8ICF0aGlzLnNsaWRlcy5sZW5ndGgpIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgdmFyIGRpc3RhbmNlID0gdGhpcy5zZWxlY3RlZFNsaWRlLnRhcmdldCAqIC0xIC0gdGhpcy54O1xuICAgIHZhciBmb3JjZSA9IGRpc3RhbmNlICogdGhpcy5vcHRpb25zLnNlbGVjdGVkQXR0cmFjdGlvbjtcbiAgICB0aGlzLmFwcGx5Rm9yY2UoZm9yY2UpO1xuICB9O1xuICByZXR1cm4gcHJvdG87XG59KTtcblxuLy8gRmxpY2tpdHkgbWFpblxuLyogZXNsaW50LWRpc2FibGUgbWF4LXBhcmFtcyAqL1xuKGZ1bmN0aW9uICh3aW5kb3csIGZhY3RvcnkpIHtcbiAgLy8gdW5pdmVyc2FsIG1vZHVsZSBkZWZpbml0aW9uXG4gIGlmICh0eXBlb2YgZGVmaW5lID09ICdmdW5jdGlvbicgJiYgZGVmaW5lLmFtZCkge1xuICAgIC8vIEFNRFxuICAgIGRlZmluZSgnZmxpY2tpdHkvanMvZmxpY2tpdHknLCBbJ2V2LWVtaXR0ZXIvZXYtZW1pdHRlcicsICdnZXQtc2l6ZS9nZXQtc2l6ZScsICdmaXp6eS11aS11dGlscy91dGlscycsICcuL2NlbGwnLCAnLi9zbGlkZScsICcuL2FuaW1hdGUnXSwgZnVuY3Rpb24gKEV2RW1pdHRlciwgZ2V0U2l6ZSwgdXRpbHMsIENlbGwsIFNsaWRlLCBhbmltYXRlUHJvdG90eXBlKSB7XG4gICAgICByZXR1cm4gZmFjdG9yeSh3aW5kb3csIEV2RW1pdHRlciwgZ2V0U2l6ZSwgdXRpbHMsIENlbGwsIFNsaWRlLCBhbmltYXRlUHJvdG90eXBlKTtcbiAgICB9KTtcbiAgfSBlbHNlIGlmICgodHlwZW9mIG1vZHVsZSA9PT0gXCJ1bmRlZmluZWRcIiA/IFwidW5kZWZpbmVkXCIgOiBfdHlwZW9mKG1vZHVsZSkpID09ICdvYmplY3QnICYmIG1vZHVsZS5leHBvcnRzKSB7XG4gICAgLy8gQ29tbW9uSlNcbiAgICBtb2R1bGUuZXhwb3J0cyA9IGZhY3Rvcnkod2luZG93LCByZXF1aXJlKCdldi1lbWl0dGVyJyksIHJlcXVpcmUoJ2dldC1zaXplJyksIHJlcXVpcmUoJ2Zpenp5LXVpLXV0aWxzJyksIHJlcXVpcmUoJy4vY2VsbCcpLCByZXF1aXJlKCcuL3NsaWRlJyksIHJlcXVpcmUoJy4vYW5pbWF0ZScpKTtcbiAgfSBlbHNlIHtcbiAgICAvLyBicm93c2VyIGdsb2JhbFxuICAgIHZhciBfRmxpY2tpdHkgPSB3aW5kb3cuRmxpY2tpdHk7XG4gICAgd2luZG93LkZsaWNraXR5ID0gZmFjdG9yeSh3aW5kb3csIHdpbmRvdy5FdkVtaXR0ZXIsIHdpbmRvdy5nZXRTaXplLCB3aW5kb3cuZml6enlVSVV0aWxzLCBfRmxpY2tpdHkuQ2VsbCwgX0ZsaWNraXR5LlNsaWRlLCBfRmxpY2tpdHkuYW5pbWF0ZVByb3RvdHlwZSk7XG4gIH1cbn0pKHdpbmRvdywgZnVuY3Rpb24gZmFjdG9yeSh3aW5kb3csIEV2RW1pdHRlciwgZ2V0U2l6ZSwgdXRpbHMsIENlbGwsIFNsaWRlLCBhbmltYXRlUHJvdG90eXBlKSB7XG4gIC8qIGVzbGludC1lbmFibGUgbWF4LXBhcmFtcyAqL1xuXG4gIC8vIHZhcnNcbiAgdmFyIGpRdWVyeSA9IHdpbmRvdy5qUXVlcnk7XG4gIHZhciBnZXRDb21wdXRlZFN0eWxlID0gd2luZG93LmdldENvbXB1dGVkU3R5bGU7XG4gIHZhciBjb25zb2xlID0gd2luZG93LmNvbnNvbGU7XG4gIGZ1bmN0aW9uIG1vdmVFbGVtZW50cyhlbGVtcywgdG9FbGVtKSB7XG4gICAgZWxlbXMgPSB1dGlscy5tYWtlQXJyYXkoZWxlbXMpO1xuICAgIHdoaWxlIChlbGVtcy5sZW5ndGgpIHtcbiAgICAgIHRvRWxlbS5hcHBlbmRDaGlsZChlbGVtcy5zaGlmdCgpKTtcbiAgICB9XG4gIH1cblxuICAvLyAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLSBGbGlja2l0eSAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLSAvL1xuXG4gIC8vIGdsb2JhbGx5IHVuaXF1ZSBpZGVudGlmaWVyc1xuICB2YXIgR1VJRCA9IDA7XG4gIC8vIGludGVybmFsIHN0b3JlIG9mIGFsbCBGbGlja2l0eSBpbnRhbmNlc1xuICB2YXIgaW5zdGFuY2VzID0ge307XG4gIGZ1bmN0aW9uIEZsaWNraXR5KGVsZW1lbnQsIG9wdGlvbnMpIHtcbiAgICB2YXIgcXVlcnlFbGVtZW50ID0gdXRpbHMuZ2V0UXVlcnlFbGVtZW50KGVsZW1lbnQpO1xuICAgIGlmICghcXVlcnlFbGVtZW50KSB7XG4gICAgICBpZiAoY29uc29sZSkge1xuICAgICAgICBjb25zb2xlLmVycm9yKCdCYWQgZWxlbWVudCBmb3IgRmxpY2tpdHk6ICcgKyAocXVlcnlFbGVtZW50IHx8IGVsZW1lbnQpKTtcbiAgICAgIH1cbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgdGhpcy5lbGVtZW50ID0gcXVlcnlFbGVtZW50O1xuICAgIC8vIGRvIG5vdCBpbml0aWFsaXplIHR3aWNlIG9uIHNhbWUgZWxlbWVudFxuICAgIGlmICh0aGlzLmVsZW1lbnQuZmxpY2tpdHlHVUlEKSB7XG4gICAgICB2YXIgaW5zdGFuY2UgPSBpbnN0YW5jZXNbdGhpcy5lbGVtZW50LmZsaWNraXR5R1VJRF07XG4gICAgICBpZiAoaW5zdGFuY2UpIGluc3RhbmNlLm9wdGlvbihvcHRpb25zKTtcbiAgICAgIHJldHVybiBpbnN0YW5jZTtcbiAgICB9XG5cbiAgICAvLyBhZGQgalF1ZXJ5XG4gICAgaWYgKGpRdWVyeSkge1xuICAgICAgdGhpcy4kZWxlbWVudCA9IGpRdWVyeSh0aGlzLmVsZW1lbnQpO1xuICAgIH1cbiAgICAvLyBvcHRpb25zXG4gICAgdGhpcy5vcHRpb25zID0gdXRpbHMuZXh0ZW5kKHt9LCB0aGlzLmNvbnN0cnVjdG9yLmRlZmF1bHRzKTtcbiAgICB0aGlzLm9wdGlvbihvcHRpb25zKTtcblxuICAgIC8vIGtpY2sgdGhpbmdzIG9mZlxuICAgIHRoaXMuX2NyZWF0ZSgpO1xuICB9XG4gIEZsaWNraXR5LmRlZmF1bHRzID0ge1xuICAgIGFjY2Vzc2liaWxpdHk6IHRydWUsXG4gICAgLy8gYWRhcHRpdmVIZWlnaHQ6IGZhbHNlLFxuICAgIGNlbGxBbGlnbjogJ2NlbnRlcicsXG4gICAgLy8gY2VsbFNlbGVjdG9yOiB1bmRlZmluZWQsXG4gICAgLy8gY29udGFpbjogZmFsc2UsXG4gICAgZnJlZVNjcm9sbEZyaWN0aW9uOiAwLjA3NSxcbiAgICAvLyBmcmljdGlvbiB3aGVuIGZyZWUtc2Nyb2xsaW5nXG4gICAgZnJpY3Rpb246IDAuMjgsXG4gICAgLy8gZnJpY3Rpb24gd2hlbiBzZWxlY3RpbmdcbiAgICBuYW1lc3BhY2VKUXVlcnlFdmVudHM6IHRydWUsXG4gICAgLy8gaW5pdGlhbEluZGV4OiAwLFxuICAgIHBlcmNlbnRQb3NpdGlvbjogdHJ1ZSxcbiAgICByZXNpemU6IHRydWUsXG4gICAgc2VsZWN0ZWRBdHRyYWN0aW9uOiAwLjAyNSxcbiAgICBzZXRHYWxsZXJ5U2l6ZTogdHJ1ZVxuICAgIC8vIHdhdGNoQ1NTOiBmYWxzZSxcbiAgICAvLyB3cmFwQXJvdW5kOiBmYWxzZVxuICB9O1xuXG4gIC8vIGhhc2ggb2YgbWV0aG9kcyB0cmlnZ2VyZWQgb24gX2NyZWF0ZSgpXG4gIEZsaWNraXR5LmNyZWF0ZU1ldGhvZHMgPSBbXTtcbiAgdmFyIHByb3RvID0gRmxpY2tpdHkucHJvdG90eXBlO1xuICAvLyBpbmhlcml0IEV2ZW50RW1pdHRlclxuICB1dGlscy5leHRlbmQocHJvdG8sIEV2RW1pdHRlci5wcm90b3R5cGUpO1xuICBwcm90by5fY3JlYXRlID0gZnVuY3Rpb24gKCkge1xuICAgIC8vIGFkZCBpZCBmb3IgRmxpY2tpdHkuZGF0YVxuICAgIHZhciBpZCA9IHRoaXMuZ3VpZCA9ICsrR1VJRDtcbiAgICB0aGlzLmVsZW1lbnQuZmxpY2tpdHlHVUlEID0gaWQ7IC8vIGV4cGFuZG9cbiAgICBpbnN0YW5jZXNbaWRdID0gdGhpczsgLy8gYXNzb2NpYXRlIHZpYSBpZFxuICAgIC8vIGluaXRpYWwgcHJvcGVydGllc1xuICAgIHRoaXMuc2VsZWN0ZWRJbmRleCA9IDA7XG4gICAgLy8gaG93IG1hbnkgZnJhbWVzIHNsaWRlciBoYXMgYmVlbiBpbiBzYW1lIHBvc2l0aW9uXG4gICAgdGhpcy5yZXN0aW5nRnJhbWVzID0gMDtcbiAgICAvLyBpbml0aWFsIHBoeXNpY3MgcHJvcGVydGllc1xuICAgIHRoaXMueCA9IDA7XG4gICAgdGhpcy52ZWxvY2l0eSA9IDA7XG4gICAgdGhpcy5vcmlnaW5TaWRlID0gdGhpcy5vcHRpb25zLnJpZ2h0VG9MZWZ0ID8gJ3JpZ2h0JyA6ICdsZWZ0JztcbiAgICAvLyBjcmVhdGUgdmlld3BvcnQgJiBzbGlkZXJcbiAgICB0aGlzLnZpZXdwb3J0ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgdGhpcy52aWV3cG9ydC5jbGFzc05hbWUgPSAnZmxpY2tpdHktdmlld3BvcnQnO1xuICAgIHRoaXMuX2NyZWF0ZVNsaWRlcigpO1xuICAgIGlmICh0aGlzLm9wdGlvbnMucmVzaXplIHx8IHRoaXMub3B0aW9ucy53YXRjaENTUykge1xuICAgICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3Jlc2l6ZScsIHRoaXMpO1xuICAgIH1cblxuICAgIC8vIGFkZCBsaXN0ZW5lcnMgZnJvbSBvbiBvcHRpb25cbiAgICBmb3IgKHZhciBldmVudE5hbWUgaW4gdGhpcy5vcHRpb25zLm9uKSB7XG4gICAgICB2YXIgbGlzdGVuZXIgPSB0aGlzLm9wdGlvbnMub25bZXZlbnROYW1lXTtcbiAgICAgIHRoaXMub24oZXZlbnROYW1lLCBsaXN0ZW5lcik7XG4gICAgfVxuICAgIEZsaWNraXR5LmNyZWF0ZU1ldGhvZHMuZm9yRWFjaChmdW5jdGlvbiAobWV0aG9kKSB7XG4gICAgICB0aGlzW21ldGhvZF0oKTtcbiAgICB9LCB0aGlzKTtcbiAgICBpZiAodGhpcy5vcHRpb25zLndhdGNoQ1NTKSB7XG4gICAgICB0aGlzLndhdGNoQ1NTKCk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuYWN0aXZhdGUoKTtcbiAgICB9XG4gIH07XG5cbiAgLyoqXG4gICAqIHNldCBvcHRpb25zXG4gICAqIEBwYXJhbSB7T2JqZWN0fSBvcHRzIC0gb3B0aW9ucyB0byBleHRlbmRcbiAgICovXG4gIHByb3RvLm9wdGlvbiA9IGZ1bmN0aW9uIChvcHRzKSB7XG4gICAgdXRpbHMuZXh0ZW5kKHRoaXMub3B0aW9ucywgb3B0cyk7XG4gIH07XG4gIHByb3RvLmFjdGl2YXRlID0gZnVuY3Rpb24gKCkge1xuICAgIGlmICh0aGlzLmlzQWN0aXZlKSB7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHRoaXMuaXNBY3RpdmUgPSB0cnVlO1xuICAgIHRoaXMuZWxlbWVudC5jbGFzc0xpc3QuYWRkKCdmbGlja2l0eS1lbmFibGVkJyk7XG4gICAgaWYgKHRoaXMub3B0aW9ucy5yaWdodFRvTGVmdCkge1xuICAgICAgdGhpcy5lbGVtZW50LmNsYXNzTGlzdC5hZGQoJ2ZsaWNraXR5LXJ0bCcpO1xuICAgIH1cbiAgICB0aGlzLmdldFNpemUoKTtcbiAgICAvLyBtb3ZlIGluaXRpYWwgY2VsbCBlbGVtZW50cyBzbyB0aGV5IGNhbiBiZSBsb2FkZWQgYXMgY2VsbHNcbiAgICB2YXIgY2VsbEVsZW1zID0gdGhpcy5fZmlsdGVyRmluZENlbGxFbGVtZW50cyh0aGlzLmVsZW1lbnQuY2hpbGRyZW4pO1xuICAgIG1vdmVFbGVtZW50cyhjZWxsRWxlbXMsIHRoaXMuc2xpZGVyKTtcbiAgICB0aGlzLnZpZXdwb3J0LmFwcGVuZENoaWxkKHRoaXMuc2xpZGVyKTtcbiAgICB0aGlzLmVsZW1lbnQuYXBwZW5kQ2hpbGQodGhpcy52aWV3cG9ydCk7XG4gICAgLy8gZ2V0IGNlbGxzIGZyb20gY2hpbGRyZW5cbiAgICB0aGlzLnJlbG9hZENlbGxzKCk7XG4gICAgaWYgKHRoaXMub3B0aW9ucy5hY2Nlc3NpYmlsaXR5KSB7XG4gICAgICAvLyBhbGxvdyBlbGVtZW50IHRvIGZvY3VzYWJsZVxuICAgICAgdGhpcy5lbGVtZW50LnRhYkluZGV4ID0gMDtcbiAgICAgIC8vIGxpc3RlbiBmb3Iga2V5IHByZXNzZXNcbiAgICAgIHRoaXMuZWxlbWVudC5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgdGhpcyk7XG4gICAgfVxuICAgIHRoaXMuZW1pdEV2ZW50KCdhY3RpdmF0ZScpO1xuICAgIHRoaXMuc2VsZWN0SW5pdGlhbEluZGV4KCk7XG4gICAgLy8gZmxhZyBmb3IgaW5pdGlhbCBhY3RpdmF0aW9uLCBmb3IgdXNpbmcgaW5pdGlhbEluZGV4XG4gICAgdGhpcy5pc0luaXRBY3RpdmF0ZWQgPSB0cnVlO1xuICAgIC8vIHJlYWR5IGV2ZW50LiAjNDkzXG4gICAgdGhpcy5kaXNwYXRjaEV2ZW50KCdyZWFkeScpO1xuICB9O1xuXG4gIC8vIHNsaWRlciBwb3NpdGlvbnMgdGhlIGNlbGxzXG4gIHByb3RvLl9jcmVhdGVTbGlkZXIgPSBmdW5jdGlvbiAoKSB7XG4gICAgLy8gc2xpZGVyIGVsZW1lbnQgZG9lcyBhbGwgdGhlIHBvc2l0aW9uaW5nXG4gICAgdmFyIHNsaWRlciA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIHNsaWRlci5jbGFzc05hbWUgPSAnZmxpY2tpdHktc2xpZGVyJztcbiAgICBzbGlkZXIuc3R5bGVbdGhpcy5vcmlnaW5TaWRlXSA9IDA7XG4gICAgdGhpcy5zbGlkZXIgPSBzbGlkZXI7XG4gIH07XG4gIHByb3RvLl9maWx0ZXJGaW5kQ2VsbEVsZW1lbnRzID0gZnVuY3Rpb24gKGVsZW1zKSB7XG4gICAgcmV0dXJuIHV0aWxzLmZpbHRlckZpbmRFbGVtZW50cyhlbGVtcywgdGhpcy5vcHRpb25zLmNlbGxTZWxlY3Rvcik7XG4gIH07XG5cbiAgLy8gZ29lcyB0aHJvdWdoIGFsbCBjaGlsZHJlblxuICBwcm90by5yZWxvYWRDZWxscyA9IGZ1bmN0aW9uICgpIHtcbiAgICAvLyBjb2xsZWN0aW9uIG9mIGl0ZW0gZWxlbWVudHNcbiAgICB0aGlzLmNlbGxzID0gdGhpcy5fbWFrZUNlbGxzKHRoaXMuc2xpZGVyLmNoaWxkcmVuKTtcbiAgICB0aGlzLnBvc2l0aW9uQ2VsbHMoKTtcbiAgICB0aGlzLl9nZXRXcmFwU2hpZnRDZWxscygpO1xuICAgIHRoaXMuc2V0R2FsbGVyeVNpemUoKTtcbiAgfTtcblxuICAvKipcbiAgICogdHVybiBlbGVtZW50cyBpbnRvIEZsaWNraXR5LkNlbGxzXG4gICAqIEBwYXJhbSB7W0FycmF5LCBOb2RlTGlzdCwgSFRNTEVsZW1lbnRdfSBlbGVtcyAtIGVsZW1lbnRzIHRvIG1ha2UgaW50byBjZWxsc1xuICAgKiBAcmV0dXJucyB7QXJyYXl9IGl0ZW1zIC0gY29sbGVjdGlvbiBvZiBuZXcgRmxpY2tpdHkgQ2VsbHNcbiAgICovXG4gIHByb3RvLl9tYWtlQ2VsbHMgPSBmdW5jdGlvbiAoZWxlbXMpIHtcbiAgICB2YXIgY2VsbEVsZW1zID0gdGhpcy5fZmlsdGVyRmluZENlbGxFbGVtZW50cyhlbGVtcyk7XG5cbiAgICAvLyBjcmVhdGUgbmV3IEZsaWNraXR5IGZvciBjb2xsZWN0aW9uXG4gICAgdmFyIGNlbGxzID0gY2VsbEVsZW1zLm1hcChmdW5jdGlvbiAoY2VsbEVsZW0pIHtcbiAgICAgIHJldHVybiBuZXcgQ2VsbChjZWxsRWxlbSwgdGhpcyk7XG4gICAgfSwgdGhpcyk7XG4gICAgcmV0dXJuIGNlbGxzO1xuICB9O1xuICBwcm90by5nZXRMYXN0Q2VsbCA9IGZ1bmN0aW9uICgpIHtcbiAgICByZXR1cm4gdGhpcy5jZWxsc1t0aGlzLmNlbGxzLmxlbmd0aCAtIDFdO1xuICB9O1xuICBwcm90by5nZXRMYXN0U2xpZGUgPSBmdW5jdGlvbiAoKSB7XG4gICAgcmV0dXJuIHRoaXMuc2xpZGVzW3RoaXMuc2xpZGVzLmxlbmd0aCAtIDFdO1xuICB9O1xuXG4gIC8vIHBvc2l0aW9ucyBhbGwgY2VsbHNcbiAgcHJvdG8ucG9zaXRpb25DZWxscyA9IGZ1bmN0aW9uICgpIHtcbiAgICAvLyBzaXplIGFsbCBjZWxsc1xuICAgIHRoaXMuX3NpemVDZWxscyh0aGlzLmNlbGxzKTtcbiAgICAvLyBwb3NpdGlvbiBhbGwgY2VsbHNcbiAgICB0aGlzLl9wb3NpdGlvbkNlbGxzKDApO1xuICB9O1xuXG4gIC8qKlxuICAgKiBwb3NpdGlvbiBjZXJ0YWluIGNlbGxzXG4gICAqIEBwYXJhbSB7SW50ZWdlcn0gaW5kZXggLSB3aGljaCBjZWxsIHRvIHN0YXJ0IHdpdGhcbiAgICovXG4gIHByb3RvLl9wb3NpdGlvbkNlbGxzID0gZnVuY3Rpb24gKGluZGV4KSB7XG4gICAgaW5kZXggPSBpbmRleCB8fCAwO1xuICAgIC8vIGFsc28gbWVhc3VyZSBtYXhDZWxsSGVpZ2h0XG4gICAgLy8gc3RhcnQgMCBpZiBwb3NpdGlvbmluZyBhbGwgY2VsbHNcbiAgICB0aGlzLm1heENlbGxIZWlnaHQgPSBpbmRleCA/IHRoaXMubWF4Q2VsbEhlaWdodCB8fCAwIDogMDtcbiAgICB2YXIgY2VsbFggPSAwO1xuICAgIC8vIGdldCBjZWxsWFxuICAgIGlmIChpbmRleCA+IDApIHtcbiAgICAgIHZhciBzdGFydENlbGwgPSB0aGlzLmNlbGxzW2luZGV4IC0gMV07XG4gICAgICBjZWxsWCA9IHN0YXJ0Q2VsbC54ICsgc3RhcnRDZWxsLnNpemUub3V0ZXJXaWR0aDtcbiAgICB9XG4gICAgdmFyIGxlbiA9IHRoaXMuY2VsbHMubGVuZ3RoO1xuICAgIGZvciAodmFyIGkgPSBpbmRleDsgaSA8IGxlbjsgaSsrKSB7XG4gICAgICB2YXIgY2VsbCA9IHRoaXMuY2VsbHNbaV07XG4gICAgICBjZWxsLnNldFBvc2l0aW9uKGNlbGxYKTtcbiAgICAgIGNlbGxYICs9IGNlbGwuc2l6ZS5vdXRlcldpZHRoO1xuICAgICAgdGhpcy5tYXhDZWxsSGVpZ2h0ID0gTWF0aC5tYXgoY2VsbC5zaXplLm91dGVySGVpZ2h0LCB0aGlzLm1heENlbGxIZWlnaHQpO1xuICAgIH1cbiAgICAvLyBrZWVwIHRyYWNrIG9mIGNlbGxYIGZvciB3cmFwLWFyb3VuZFxuICAgIHRoaXMuc2xpZGVhYmxlV2lkdGggPSBjZWxsWDtcbiAgICAvLyBzbGlkZXNcbiAgICB0aGlzLnVwZGF0ZVNsaWRlcygpO1xuICAgIC8vIGNvbnRhaW4gc2xpZGVzIHRhcmdldFxuICAgIHRoaXMuX2NvbnRhaW5TbGlkZXMoKTtcbiAgICAvLyB1cGRhdGUgc2xpZGVzV2lkdGhcbiAgICB0aGlzLnNsaWRlc1dpZHRoID0gbGVuID8gdGhpcy5nZXRMYXN0U2xpZGUoKS50YXJnZXQgLSB0aGlzLnNsaWRlc1swXS50YXJnZXQgOiAwO1xuICB9O1xuXG4gIC8qKlxuICAgKiBjZWxsLmdldFNpemUoKSBvbiBtdWx0aXBsZSBjZWxsc1xuICAgKiBAcGFyYW0ge0FycmF5fSBjZWxscyAtIGNlbGxzIHRvIHNpemVcbiAgICovXG4gIHByb3RvLl9zaXplQ2VsbHMgPSBmdW5jdGlvbiAoY2VsbHMpIHtcbiAgICBjZWxscy5mb3JFYWNoKGZ1bmN0aW9uIChjZWxsKSB7XG4gICAgICBjZWxsLmdldFNpemUoKTtcbiAgICB9KTtcbiAgfTtcblxuICAvLyAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLSAgLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0gLy9cblxuICBwcm90by51cGRhdGVTbGlkZXMgPSBmdW5jdGlvbiAoKSB7XG4gICAgdGhpcy5zbGlkZXMgPSBbXTtcbiAgICBpZiAoIXRoaXMuY2VsbHMubGVuZ3RoKSB7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHZhciBzbGlkZSA9IG5ldyBTbGlkZSh0aGlzKTtcbiAgICB0aGlzLnNsaWRlcy5wdXNoKHNsaWRlKTtcbiAgICB2YXIgaXNPcmlnaW5MZWZ0ID0gdGhpcy5vcmlnaW5TaWRlID09ICdsZWZ0JztcbiAgICB2YXIgbmV4dE1hcmdpbiA9IGlzT3JpZ2luTGVmdCA/ICdtYXJnaW5SaWdodCcgOiAnbWFyZ2luTGVmdCc7XG4gICAgdmFyIGNhbkNlbGxGaXQgPSB0aGlzLl9nZXRDYW5DZWxsRml0KCk7XG4gICAgdGhpcy5jZWxscy5mb3JFYWNoKGZ1bmN0aW9uIChjZWxsLCBpKSB7XG4gICAgICAvLyBqdXN0IGFkZCBjZWxsIGlmIGZpcnN0IGNlbGwgaW4gc2xpZGVcbiAgICAgIGlmICghc2xpZGUuY2VsbHMubGVuZ3RoKSB7XG4gICAgICAgIHNsaWRlLmFkZENlbGwoY2VsbCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIHZhciBzbGlkZVdpZHRoID0gc2xpZGUub3V0ZXJXaWR0aCAtIHNsaWRlLmZpcnN0TWFyZ2luICsgKGNlbGwuc2l6ZS5vdXRlcldpZHRoIC0gY2VsbC5zaXplW25leHRNYXJnaW5dKTtcbiAgICAgIGlmIChjYW5DZWxsRml0LmNhbGwodGhpcywgaSwgc2xpZGVXaWR0aCkpIHtcbiAgICAgICAgc2xpZGUuYWRkQ2VsbChjZWxsKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIC8vIGRvZXNuJ3QgZml0LCBuZXcgc2xpZGVcbiAgICAgICAgc2xpZGUudXBkYXRlVGFyZ2V0KCk7XG4gICAgICAgIHNsaWRlID0gbmV3IFNsaWRlKHRoaXMpO1xuICAgICAgICB0aGlzLnNsaWRlcy5wdXNoKHNsaWRlKTtcbiAgICAgICAgc2xpZGUuYWRkQ2VsbChjZWxsKTtcbiAgICAgIH1cbiAgICB9LCB0aGlzKTtcbiAgICAvLyBsYXN0IHNsaWRlXG4gICAgc2xpZGUudXBkYXRlVGFyZ2V0KCk7XG4gICAgLy8gdXBkYXRlIC5zZWxlY3RlZFNsaWRlXG4gICAgdGhpcy51cGRhdGVTZWxlY3RlZFNsaWRlKCk7XG4gIH07XG4gIHByb3RvLl9nZXRDYW5DZWxsRml0ID0gZnVuY3Rpb24gKCkge1xuICAgIHZhciBncm91cENlbGxzID0gdGhpcy5vcHRpb25zLmdyb3VwQ2VsbHM7XG4gICAgaWYgKCFncm91cENlbGxzKSB7XG4gICAgICByZXR1cm4gZnVuY3Rpb24gKCkge1xuICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICB9O1xuICAgIH0gZWxzZSBpZiAodHlwZW9mIGdyb3VwQ2VsbHMgPT0gJ251bWJlcicpIHtcbiAgICAgIC8vIGdyb3VwIGJ5IG51bWJlci4gMyAtPiBbMCwxLDJdLCBbMyw0LDVdLCAuLi5cbiAgICAgIHZhciBudW1iZXIgPSBwYXJzZUludChncm91cENlbGxzLCAxMCk7XG4gICAgICByZXR1cm4gZnVuY3Rpb24gKGkpIHtcbiAgICAgICAgcmV0dXJuIGkgJSBudW1iZXIgIT09IDA7XG4gICAgICB9O1xuICAgIH1cbiAgICAvLyBkZWZhdWx0LCBncm91cCBieSB3aWR0aCBvZiBzbGlkZVxuICAgIC8vIHBhcnNlICc3NSVcbiAgICB2YXIgcGVyY2VudE1hdGNoID0gdHlwZW9mIGdyb3VwQ2VsbHMgPT0gJ3N0cmluZycgJiYgZ3JvdXBDZWxscy5tYXRjaCgvXihcXGQrKSUkLyk7XG4gICAgdmFyIHBlcmNlbnQgPSBwZXJjZW50TWF0Y2ggPyBwYXJzZUludChwZXJjZW50TWF0Y2hbMV0sIDEwKSAvIDEwMCA6IDE7XG4gICAgcmV0dXJuIGZ1bmN0aW9uIChpLCBzbGlkZVdpZHRoKSB7XG4gICAgICAvKiBlc2xpbnQtZGlzYWJsZS1uZXh0LWxpbmUgbm8taW52YWxpZC10aGlzICovXG4gICAgICByZXR1cm4gc2xpZGVXaWR0aCA8PSAodGhpcy5zaXplLmlubmVyV2lkdGggKyAxKSAqIHBlcmNlbnQ7XG4gICAgfTtcbiAgfTtcblxuICAvLyBhbGlhcyBfaW5pdCBmb3IgalF1ZXJ5IHBsdWdpbiAuZmxpY2tpdHkoKVxuICBwcm90by5faW5pdCA9IHByb3RvLnJlcG9zaXRpb24gPSBmdW5jdGlvbiAoKSB7XG4gICAgdGhpcy5wb3NpdGlvbkNlbGxzKCk7XG4gICAgdGhpcy5wb3NpdGlvblNsaWRlckF0U2VsZWN0ZWQoKTtcbiAgfTtcbiAgcHJvdG8uZ2V0U2l6ZSA9IGZ1bmN0aW9uICgpIHtcbiAgICB0aGlzLnNpemUgPSBnZXRTaXplKHRoaXMuZWxlbWVudCk7XG4gICAgdGhpcy5zZXRDZWxsQWxpZ24oKTtcbiAgICB0aGlzLmN1cnNvclBvc2l0aW9uID0gdGhpcy5zaXplLmlubmVyV2lkdGggKiB0aGlzLmNlbGxBbGlnbjtcbiAgfTtcbiAgdmFyIGNlbGxBbGlnblNob3J0aGFuZHMgPSB7XG4gICAgLy8gY2VsbCBhbGlnbiwgdGhlbiBiYXNlZCBvbiBvcmlnaW4gc2lkZVxuICAgIGNlbnRlcjoge1xuICAgICAgbGVmdDogMC41LFxuICAgICAgcmlnaHQ6IDAuNVxuICAgIH0sXG4gICAgbGVmdDoge1xuICAgICAgbGVmdDogMCxcbiAgICAgIHJpZ2h0OiAxXG4gICAgfSxcbiAgICByaWdodDoge1xuICAgICAgcmlnaHQ6IDAsXG4gICAgICBsZWZ0OiAxXG4gICAgfVxuICB9O1xuICBwcm90by5zZXRDZWxsQWxpZ24gPSBmdW5jdGlvbiAoKSB7XG4gICAgdmFyIHNob3J0aGFuZCA9IGNlbGxBbGlnblNob3J0aGFuZHNbdGhpcy5vcHRpb25zLmNlbGxBbGlnbl07XG4gICAgdGhpcy5jZWxsQWxpZ24gPSBzaG9ydGhhbmQgPyBzaG9ydGhhbmRbdGhpcy5vcmlnaW5TaWRlXSA6IHRoaXMub3B0aW9ucy5jZWxsQWxpZ247XG4gIH07XG4gIHByb3RvLnNldEdhbGxlcnlTaXplID0gZnVuY3Rpb24gKCkge1xuICAgIGlmICh0aGlzLm9wdGlvbnMuc2V0R2FsbGVyeVNpemUpIHtcbiAgICAgIHZhciBoZWlnaHQgPSB0aGlzLm9wdGlvbnMuYWRhcHRpdmVIZWlnaHQgJiYgdGhpcy5zZWxlY3RlZFNsaWRlID8gdGhpcy5zZWxlY3RlZFNsaWRlLmhlaWdodCA6IHRoaXMubWF4Q2VsbEhlaWdodDtcbiAgICAgIHRoaXMudmlld3BvcnQuc3R5bGUuaGVpZ2h0ID0gaGVpZ2h0ICsgJ3B4JztcbiAgICB9XG4gIH07XG4gIHByb3RvLl9nZXRXcmFwU2hpZnRDZWxscyA9IGZ1bmN0aW9uICgpIHtcbiAgICAvLyBvbmx5IGZvciB3cmFwLWFyb3VuZFxuICAgIGlmICghdGhpcy5vcHRpb25zLndyYXBBcm91bmQpIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgLy8gdW5zaGlmdCBwcmV2aW91cyBjZWxsc1xuICAgIHRoaXMuX3Vuc2hpZnRDZWxscyh0aGlzLmJlZm9yZVNoaWZ0Q2VsbHMpO1xuICAgIHRoaXMuX3Vuc2hpZnRDZWxscyh0aGlzLmFmdGVyU2hpZnRDZWxscyk7XG4gICAgLy8gZ2V0IGJlZm9yZSBjZWxsc1xuICAgIC8vIGluaXRpYWwgZ2FwXG4gICAgdmFyIGdhcFggPSB0aGlzLmN1cnNvclBvc2l0aW9uO1xuICAgIHZhciBjZWxsSW5kZXggPSB0aGlzLmNlbGxzLmxlbmd0aCAtIDE7XG4gICAgdGhpcy5iZWZvcmVTaGlmdENlbGxzID0gdGhpcy5fZ2V0R2FwQ2VsbHMoZ2FwWCwgY2VsbEluZGV4LCAtMSk7XG4gICAgLy8gZ2V0IGFmdGVyIGNlbGxzXG4gICAgLy8gZW5kaW5nIGdhcCBiZXR3ZWVuIGxhc3QgY2VsbCBhbmQgZW5kIG9mIGdhbGxlcnkgdmlld3BvcnRcbiAgICBnYXBYID0gdGhpcy5zaXplLmlubmVyV2lkdGggLSB0aGlzLmN1cnNvclBvc2l0aW9uO1xuICAgIC8vIHN0YXJ0IGNsb25pbmcgYXQgZmlyc3QgY2VsbCwgd29ya2luZyBmb3J3YXJkc1xuICAgIHRoaXMuYWZ0ZXJTaGlmdENlbGxzID0gdGhpcy5fZ2V0R2FwQ2VsbHMoZ2FwWCwgMCwgMSk7XG4gIH07XG4gIHByb3RvLl9nZXRHYXBDZWxscyA9IGZ1bmN0aW9uIChnYXBYLCBjZWxsSW5kZXgsIGluY3JlbWVudCkge1xuICAgIC8vIGtlZXAgYWRkaW5nIGNlbGxzIHVudGlsIHRoZSBjb3ZlciB0aGUgaW5pdGlhbCBnYXBcbiAgICB2YXIgY2VsbHMgPSBbXTtcbiAgICB3aGlsZSAoZ2FwWCA+IDApIHtcbiAgICAgIHZhciBjZWxsID0gdGhpcy5jZWxsc1tjZWxsSW5kZXhdO1xuICAgICAgaWYgKCFjZWxsKSB7XG4gICAgICAgIGJyZWFrO1xuICAgICAgfVxuICAgICAgY2VsbHMucHVzaChjZWxsKTtcbiAgICAgIGNlbGxJbmRleCArPSBpbmNyZW1lbnQ7XG4gICAgICBnYXBYIC09IGNlbGwuc2l6ZS5vdXRlcldpZHRoO1xuICAgIH1cbiAgICByZXR1cm4gY2VsbHM7XG4gIH07XG5cbiAgLy8gLS0tLS0gY29udGFpbiAtLS0tLSAvL1xuXG4gIC8vIGNvbnRhaW4gY2VsbCB0YXJnZXRzIHNvIG5vIGV4Y2VzcyBzbGlkaW5nXG4gIHByb3RvLl9jb250YWluU2xpZGVzID0gZnVuY3Rpb24gKCkge1xuICAgIGlmICghdGhpcy5vcHRpb25zLmNvbnRhaW4gfHwgdGhpcy5vcHRpb25zLndyYXBBcm91bmQgfHwgIXRoaXMuY2VsbHMubGVuZ3RoKSB7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHZhciBpc1JpZ2h0VG9MZWZ0ID0gdGhpcy5vcHRpb25zLnJpZ2h0VG9MZWZ0O1xuICAgIHZhciBiZWdpbk1hcmdpbiA9IGlzUmlnaHRUb0xlZnQgPyAnbWFyZ2luUmlnaHQnIDogJ21hcmdpbkxlZnQnO1xuICAgIHZhciBlbmRNYXJnaW4gPSBpc1JpZ2h0VG9MZWZ0ID8gJ21hcmdpbkxlZnQnIDogJ21hcmdpblJpZ2h0JztcbiAgICB2YXIgY29udGVudFdpZHRoID0gdGhpcy5zbGlkZWFibGVXaWR0aCAtIHRoaXMuZ2V0TGFzdENlbGwoKS5zaXplW2VuZE1hcmdpbl07XG4gICAgLy8gY29udGVudCBpcyBsZXNzIHRoYW4gZ2FsbGVyeSBzaXplXG4gICAgdmFyIGlzQ29udGVudFNtYWxsZXIgPSBjb250ZW50V2lkdGggPCB0aGlzLnNpemUuaW5uZXJXaWR0aDtcbiAgICAvLyBib3VuZHNcbiAgICB2YXIgYmVnaW5Cb3VuZCA9IHRoaXMuY3Vyc29yUG9zaXRpb24gKyB0aGlzLmNlbGxzWzBdLnNpemVbYmVnaW5NYXJnaW5dO1xuICAgIHZhciBlbmRCb3VuZCA9IGNvbnRlbnRXaWR0aCAtIHRoaXMuc2l6ZS5pbm5lcldpZHRoICogKDEgLSB0aGlzLmNlbGxBbGlnbik7XG4gICAgLy8gY29udGFpbiBlYWNoIGNlbGwgdGFyZ2V0XG4gICAgdGhpcy5zbGlkZXMuZm9yRWFjaChmdW5jdGlvbiAoc2xpZGUpIHtcbiAgICAgIGlmIChpc0NvbnRlbnRTbWFsbGVyKSB7XG4gICAgICAgIC8vIGFsbCBjZWxscyBmaXQgaW5zaWRlIGdhbGxlcnlcbiAgICAgICAgc2xpZGUudGFyZ2V0ID0gY29udGVudFdpZHRoICogdGhpcy5jZWxsQWxpZ247XG4gICAgICB9IGVsc2Uge1xuICAgICAgICAvLyBjb250YWluIHRvIGJvdW5kc1xuICAgICAgICBzbGlkZS50YXJnZXQgPSBNYXRoLm1heChzbGlkZS50YXJnZXQsIGJlZ2luQm91bmQpO1xuICAgICAgICBzbGlkZS50YXJnZXQgPSBNYXRoLm1pbihzbGlkZS50YXJnZXQsIGVuZEJvdW5kKTtcbiAgICAgIH1cbiAgICB9LCB0aGlzKTtcbiAgfTtcblxuICAvLyAtLS0tLSAgLS0tLS0gLy9cblxuICAvKipcbiAgICogZW1pdHMgZXZlbnRzIHZpYSBldmVudEVtaXR0ZXIgYW5kIGpRdWVyeSBldmVudHNcbiAgICogQHBhcmFtIHtTdHJpbmd9IHR5cGUgLSBuYW1lIG9mIGV2ZW50XG4gICAqIEBwYXJhbSB7RXZlbnR9IGV2ZW50IC0gb3JpZ2luYWwgZXZlbnRcbiAgICogQHBhcmFtIHtBcnJheX0gYXJncyAtIGV4dHJhIGFyZ3VtZW50c1xuICAgKi9cbiAgcHJvdG8uZGlzcGF0Y2hFdmVudCA9IGZ1bmN0aW9uICh0eXBlLCBldmVudCwgYXJncykge1xuICAgIHZhciBlbWl0QXJncyA9IGV2ZW50ID8gW2V2ZW50XS5jb25jYXQoYXJncykgOiBhcmdzO1xuICAgIHRoaXMuZW1pdEV2ZW50KHR5cGUsIGVtaXRBcmdzKTtcbiAgICBpZiAoalF1ZXJ5ICYmIHRoaXMuJGVsZW1lbnQpIHtcbiAgICAgIC8vIGRlZmF1bHQgdHJpZ2dlciB3aXRoIHR5cGUgaWYgbm8gZXZlbnRcbiAgICAgIHR5cGUgKz0gdGhpcy5vcHRpb25zLm5hbWVzcGFjZUpRdWVyeUV2ZW50cyA/ICcuZmxpY2tpdHknIDogJyc7XG4gICAgICB2YXIgJGV2ZW50ID0gdHlwZTtcbiAgICAgIGlmIChldmVudCkge1xuICAgICAgICAvLyBjcmVhdGUgalF1ZXJ5IGV2ZW50XG4gICAgICAgIHZhciBqUUV2ZW50ID0gbmV3IGpRdWVyeS5FdmVudChldmVudCk7XG4gICAgICAgIGpRRXZlbnQudHlwZSA9IHR5cGU7XG4gICAgICAgICRldmVudCA9IGpRRXZlbnQ7XG4gICAgICB9XG4gICAgICB0aGlzLiRlbGVtZW50LnRyaWdnZXIoJGV2ZW50LCBhcmdzKTtcbiAgICB9XG4gIH07XG5cbiAgLy8gLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0gc2VsZWN0IC0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tIC8vXG5cbiAgLyoqXG4gICAqIEBwYXJhbSB7SW50ZWdlcn0gaW5kZXggLSBpbmRleCBvZiB0aGUgc2xpZGVcbiAgICogQHBhcmFtIHtCb29sZWFufSBpc1dyYXAgLSB3aWxsIHdyYXAtYXJvdW5kIHRvIGxhc3QvZmlyc3QgaWYgYXQgdGhlIGVuZFxuICAgKiBAcGFyYW0ge0Jvb2xlYW59IGlzSW5zdGFudCAtIHdpbGwgaW1tZWRpYXRlbHkgc2V0IHBvc2l0aW9uIGF0IHNlbGVjdGVkIGNlbGxcbiAgICovXG4gIHByb3RvLnNlbGVjdCA9IGZ1bmN0aW9uIChpbmRleCwgaXNXcmFwLCBpc0luc3RhbnQpIHtcbiAgICBpZiAoIXRoaXMuaXNBY3RpdmUpIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaW5kZXggPSBwYXJzZUludChpbmRleCwgMTApO1xuICAgIHRoaXMuX3dyYXBTZWxlY3QoaW5kZXgpO1xuICAgIGlmICh0aGlzLm9wdGlvbnMud3JhcEFyb3VuZCB8fCBpc1dyYXApIHtcbiAgICAgIGluZGV4ID0gdXRpbHMubW9kdWxvKGluZGV4LCB0aGlzLnNsaWRlcy5sZW5ndGgpO1xuICAgIH1cbiAgICAvLyBiYWlsIGlmIGludmFsaWQgaW5kZXhcbiAgICBpZiAoIXRoaXMuc2xpZGVzW2luZGV4XSkge1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB2YXIgcHJldkluZGV4ID0gdGhpcy5zZWxlY3RlZEluZGV4O1xuICAgIHRoaXMuc2VsZWN0ZWRJbmRleCA9IGluZGV4O1xuICAgIHRoaXMudXBkYXRlU2VsZWN0ZWRTbGlkZSgpO1xuICAgIGlmIChpc0luc3RhbnQpIHtcbiAgICAgIHRoaXMucG9zaXRpb25TbGlkZXJBdFNlbGVjdGVkKCk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuc3RhcnRBbmltYXRpb24oKTtcbiAgICB9XG4gICAgaWYgKHRoaXMub3B0aW9ucy5hZGFwdGl2ZUhlaWdodCkge1xuICAgICAgdGhpcy5zZXRHYWxsZXJ5U2l6ZSgpO1xuICAgIH1cbiAgICAvLyBldmVudHNcbiAgICB0aGlzLmRpc3BhdGNoRXZlbnQoJ3NlbGVjdCcsIG51bGwsIFtpbmRleF0pO1xuICAgIC8vIGNoYW5nZSBldmVudCBpZiBuZXcgaW5kZXhcbiAgICBpZiAoaW5kZXggIT0gcHJldkluZGV4KSB7XG4gICAgICB0aGlzLmRpc3BhdGNoRXZlbnQoJ2NoYW5nZScsIG51bGwsIFtpbmRleF0pO1xuICAgIH1cbiAgICAvLyBvbGQgdjEgZXZlbnQgbmFtZSwgcmVtb3ZlIGluIHYzXG4gICAgdGhpcy5kaXNwYXRjaEV2ZW50KCdjZWxsU2VsZWN0Jyk7XG4gIH07XG5cbiAgLy8gd3JhcHMgcG9zaXRpb24gZm9yIHdyYXBBcm91bmQsIHRvIG1vdmUgdG8gY2xvc2VzdCBzbGlkZS4gIzExM1xuICBwcm90by5fd3JhcFNlbGVjdCA9IGZ1bmN0aW9uIChpbmRleCkge1xuICAgIHZhciBsZW4gPSB0aGlzLnNsaWRlcy5sZW5ndGg7XG4gICAgdmFyIGlzV3JhcHBpbmcgPSB0aGlzLm9wdGlvbnMud3JhcEFyb3VuZCAmJiBsZW4gPiAxO1xuICAgIGlmICghaXNXcmFwcGluZykge1xuICAgICAgcmV0dXJuIGluZGV4O1xuICAgIH1cbiAgICB2YXIgd3JhcEluZGV4ID0gdXRpbHMubW9kdWxvKGluZGV4LCBsZW4pO1xuICAgIC8vIGdvIHRvIHNob3J0ZXN0XG4gICAgdmFyIGRlbHRhID0gTWF0aC5hYnMod3JhcEluZGV4IC0gdGhpcy5zZWxlY3RlZEluZGV4KTtcbiAgICB2YXIgYmFja1dyYXBEZWx0YSA9IE1hdGguYWJzKHdyYXBJbmRleCArIGxlbiAtIHRoaXMuc2VsZWN0ZWRJbmRleCk7XG4gICAgdmFyIGZvcmV3YXJkV3JhcERlbHRhID0gTWF0aC5hYnMod3JhcEluZGV4IC0gbGVuIC0gdGhpcy5zZWxlY3RlZEluZGV4KTtcbiAgICBpZiAoIXRoaXMuaXNEcmFnU2VsZWN0ICYmIGJhY2tXcmFwRGVsdGEgPCBkZWx0YSkge1xuICAgICAgaW5kZXggKz0gbGVuO1xuICAgIH0gZWxzZSBpZiAoIXRoaXMuaXNEcmFnU2VsZWN0ICYmIGZvcmV3YXJkV3JhcERlbHRhIDwgZGVsdGEpIHtcbiAgICAgIGluZGV4IC09IGxlbjtcbiAgICB9XG4gICAgLy8gd3JhcCBwb3NpdGlvbiBzbyBzbGlkZXIgaXMgd2l0aGluIG5vcm1hbCBhcmVhXG4gICAgaWYgKGluZGV4IDwgMCkge1xuICAgICAgdGhpcy54IC09IHRoaXMuc2xpZGVhYmxlV2lkdGg7XG4gICAgfSBlbHNlIGlmIChpbmRleCA+PSBsZW4pIHtcbiAgICAgIHRoaXMueCArPSB0aGlzLnNsaWRlYWJsZVdpZHRoO1xuICAgIH1cbiAgfTtcbiAgcHJvdG8ucHJldmlvdXMgPSBmdW5jdGlvbiAoaXNXcmFwLCBpc0luc3RhbnQpIHtcbiAgICB0aGlzLnNlbGVjdCh0aGlzLnNlbGVjdGVkSW5kZXggLSAxLCBpc1dyYXAsIGlzSW5zdGFudCk7XG4gIH07XG4gIHByb3RvLm5leHQgPSBmdW5jdGlvbiAoaXNXcmFwLCBpc0luc3RhbnQpIHtcbiAgICB0aGlzLnNlbGVjdCh0aGlzLnNlbGVjdGVkSW5kZXggKyAxLCBpc1dyYXAsIGlzSW5zdGFudCk7XG4gIH07XG4gIHByb3RvLnVwZGF0ZVNlbGVjdGVkU2xpZGUgPSBmdW5jdGlvbiAoKSB7XG4gICAgdmFyIHNsaWRlID0gdGhpcy5zbGlkZXNbdGhpcy5zZWxlY3RlZEluZGV4XTtcbiAgICAvLyBzZWxlY3RlZEluZGV4IGNvdWxkIGJlIG91dHNpZGUgb2Ygc2xpZGVzLCBpZiB0cmlnZ2VyZWQgYmVmb3JlIHJlc2l6ZSgpXG4gICAgaWYgKCFzbGlkZSkge1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICAvLyB1bnNlbGVjdCBwcmV2aW91cyBzZWxlY3RlZCBzbGlkZVxuICAgIHRoaXMudW5zZWxlY3RTZWxlY3RlZFNsaWRlKCk7XG4gICAgLy8gdXBkYXRlIG5ldyBzZWxlY3RlZCBzbGlkZVxuICAgIHRoaXMuc2VsZWN0ZWRTbGlkZSA9IHNsaWRlO1xuICAgIHNsaWRlLnNlbGVjdCgpO1xuICAgIHRoaXMuc2VsZWN0ZWRDZWxscyA9IHNsaWRlLmNlbGxzO1xuICAgIHRoaXMuc2VsZWN0ZWRFbGVtZW50cyA9IHNsaWRlLmdldENlbGxFbGVtZW50cygpO1xuICAgIC8vIEhBQ0s6IHNlbGVjdGVkQ2VsbCAmIHNlbGVjdGVkRWxlbWVudCBpcyBmaXJzdCBjZWxsIGluIHNsaWRlLCBiYWNrd2FyZHMgY29tcGF0aWJpbGl0eVxuICAgIC8vIFJlbW92ZSBpbiB2Mz9cbiAgICB0aGlzLnNlbGVjdGVkQ2VsbCA9IHNsaWRlLmNlbGxzWzBdO1xuICAgIHRoaXMuc2VsZWN0ZWRFbGVtZW50ID0gdGhpcy5zZWxlY3RlZEVsZW1lbnRzWzBdO1xuICB9O1xuICBwcm90by51bnNlbGVjdFNlbGVjdGVkU2xpZGUgPSBmdW5jdGlvbiAoKSB7XG4gICAgaWYgKHRoaXMuc2VsZWN0ZWRTbGlkZSkge1xuICAgICAgdGhpcy5zZWxlY3RlZFNsaWRlLnVuc2VsZWN0KCk7XG4gICAgfVxuICB9O1xuICBwcm90by5zZWxlY3RJbml0aWFsSW5kZXggPSBmdW5jdGlvbiAoKSB7XG4gICAgdmFyIGluaXRpYWxJbmRleCA9IHRoaXMub3B0aW9ucy5pbml0aWFsSW5kZXg7XG4gICAgLy8gYWxyZWFkeSBhY3RpdmF0ZWQsIHNlbGVjdCBwcmV2aW91cyBzZWxlY3RlZEluZGV4XG4gICAgaWYgKHRoaXMuaXNJbml0QWN0aXZhdGVkKSB7XG4gICAgICB0aGlzLnNlbGVjdCh0aGlzLnNlbGVjdGVkSW5kZXgsIGZhbHNlLCB0cnVlKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgLy8gc2VsZWN0IHdpdGggc2VsZWN0b3Igc3RyaW5nXG4gICAgaWYgKGluaXRpYWxJbmRleCAmJiB0eXBlb2YgaW5pdGlhbEluZGV4ID09ICdzdHJpbmcnKSB7XG4gICAgICB2YXIgY2VsbCA9IHRoaXMucXVlcnlDZWxsKGluaXRpYWxJbmRleCk7XG4gICAgICBpZiAoY2VsbCkge1xuICAgICAgICB0aGlzLnNlbGVjdENlbGwoaW5pdGlhbEluZGV4LCBmYWxzZSwgdHJ1ZSk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICB9XG4gICAgdmFyIGluZGV4ID0gMDtcbiAgICAvLyBzZWxlY3Qgd2l0aCBudW1iZXJcbiAgICBpZiAoaW5pdGlhbEluZGV4ICYmIHRoaXMuc2xpZGVzW2luaXRpYWxJbmRleF0pIHtcbiAgICAgIGluZGV4ID0gaW5pdGlhbEluZGV4O1xuICAgIH1cbiAgICAvLyBzZWxlY3QgaW5zdGFudGx5XG4gICAgdGhpcy5zZWxlY3QoaW5kZXgsIGZhbHNlLCB0cnVlKTtcbiAgfTtcblxuICAvKipcbiAgICogc2VsZWN0IHNsaWRlIGZyb20gbnVtYmVyIG9yIGNlbGwgZWxlbWVudFxuICAgKiBAcGFyYW0ge1tFbGVtZW50LCBOdW1iZXJdfSB2YWx1ZSAtIHplcm8tYmFzZWQgaW5kZXggb3IgZWxlbWVudCB0byBzZWxlY3RcbiAgICogQHBhcmFtIHtCb29sZWFufSBpc1dyYXAgLSBlbmFibGVzIHdyYXBwaW5nIGFyb3VuZCBmb3IgZXh0cmEgaW5kZXhcbiAgICogQHBhcmFtIHtCb29sZWFufSBpc0luc3RhbnQgLSBkaXNhYmxlcyBzbGlkZSBhbmltYXRpb25cbiAgICovXG4gIHByb3RvLnNlbGVjdENlbGwgPSBmdW5jdGlvbiAodmFsdWUsIGlzV3JhcCwgaXNJbnN0YW50KSB7XG4gICAgLy8gZ2V0IGNlbGxcbiAgICB2YXIgY2VsbCA9IHRoaXMucXVlcnlDZWxsKHZhbHVlKTtcbiAgICBpZiAoIWNlbGwpIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgdmFyIGluZGV4ID0gdGhpcy5nZXRDZWxsU2xpZGVJbmRleChjZWxsKTtcbiAgICB0aGlzLnNlbGVjdChpbmRleCwgaXNXcmFwLCBpc0luc3RhbnQpO1xuICB9O1xuICBwcm90by5nZXRDZWxsU2xpZGVJbmRleCA9IGZ1bmN0aW9uIChjZWxsKSB7XG4gICAgLy8gZ2V0IGluZGV4IG9mIHNsaWRlcyB0aGF0IGhhcyBjZWxsXG4gICAgZm9yICh2YXIgaSA9IDA7IGkgPCB0aGlzLnNsaWRlcy5sZW5ndGg7IGkrKykge1xuICAgICAgdmFyIHNsaWRlID0gdGhpcy5zbGlkZXNbaV07XG4gICAgICB2YXIgaW5kZXggPSBzbGlkZS5jZWxscy5pbmRleE9mKGNlbGwpO1xuICAgICAgaWYgKGluZGV4ICE9IC0xKSB7XG4gICAgICAgIHJldHVybiBpO1xuICAgICAgfVxuICAgIH1cbiAgfTtcblxuICAvLyAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLSBnZXQgY2VsbHMgLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0gLy9cblxuICAvKipcbiAgICogZ2V0IEZsaWNraXR5LkNlbGwsIGdpdmVuIGFuIEVsZW1lbnRcbiAgICogQHBhcmFtIHtFbGVtZW50fSBlbGVtIC0gbWF0Y2hpbmcgY2VsbCBlbGVtZW50XG4gICAqIEByZXR1cm5zIHtGbGlja2l0eS5DZWxsfSBjZWxsIC0gbWF0Y2hpbmcgY2VsbFxuICAgKi9cbiAgcHJvdG8uZ2V0Q2VsbCA9IGZ1bmN0aW9uIChlbGVtKSB7XG4gICAgLy8gbG9vcCB0aHJvdWdoIGNlbGxzIHRvIGdldCB0aGUgb25lIHRoYXQgbWF0Y2hlc1xuICAgIGZvciAodmFyIGkgPSAwOyBpIDwgdGhpcy5jZWxscy5sZW5ndGg7IGkrKykge1xuICAgICAgdmFyIGNlbGwgPSB0aGlzLmNlbGxzW2ldO1xuICAgICAgaWYgKGNlbGwuZWxlbWVudCA9PSBlbGVtKSB7XG4gICAgICAgIHJldHVybiBjZWxsO1xuICAgICAgfVxuICAgIH1cbiAgfTtcblxuICAvKipcbiAgICogZ2V0IGNvbGxlY3Rpb24gb2YgRmxpY2tpdHkuQ2VsbHMsIGdpdmVuIEVsZW1lbnRzXG4gICAqIEBwYXJhbSB7W0VsZW1lbnQsIEFycmF5LCBOb2RlTGlzdF19IGVsZW1zIC0gbXVsdGlwbGUgZWxlbWVudHNcbiAgICogQHJldHVybnMge0FycmF5fSBjZWxscyAtIEZsaWNraXR5LkNlbGxzXG4gICAqL1xuICBwcm90by5nZXRDZWxscyA9IGZ1bmN0aW9uIChlbGVtcykge1xuICAgIGVsZW1zID0gdXRpbHMubWFrZUFycmF5KGVsZW1zKTtcbiAgICB2YXIgY2VsbHMgPSBbXTtcbiAgICBlbGVtcy5mb3JFYWNoKGZ1bmN0aW9uIChlbGVtKSB7XG4gICAgICB2YXIgY2VsbCA9IHRoaXMuZ2V0Q2VsbChlbGVtKTtcbiAgICAgIGlmIChjZWxsKSB7XG4gICAgICAgIGNlbGxzLnB1c2goY2VsbCk7XG4gICAgICB9XG4gICAgfSwgdGhpcyk7XG4gICAgcmV0dXJuIGNlbGxzO1xuICB9O1xuXG4gIC8qKlxuICAgKiBnZXQgY2VsbCBlbGVtZW50c1xuICAgKiBAcmV0dXJucyB7QXJyYXl9IGNlbGxFbGVtc1xuICAgKi9cbiAgcHJvdG8uZ2V0Q2VsbEVsZW1lbnRzID0gZnVuY3Rpb24gKCkge1xuICAgIHJldHVybiB0aGlzLmNlbGxzLm1hcChmdW5jdGlvbiAoY2VsbCkge1xuICAgICAgcmV0dXJuIGNlbGwuZWxlbWVudDtcbiAgICB9KTtcbiAgfTtcblxuICAvKipcbiAgICogZ2V0IHBhcmVudCBjZWxsIGZyb20gYW4gZWxlbWVudFxuICAgKiBAcGFyYW0ge0VsZW1lbnR9IGVsZW0gLSBjaGlsZCBlbGVtZW50XG4gICAqIEByZXR1cm5zIHtGbGlja2l0LkNlbGx9IGNlbGwgLSBwYXJlbnQgY2VsbFxuICAgKi9cbiAgcHJvdG8uZ2V0UGFyZW50Q2VsbCA9IGZ1bmN0aW9uIChlbGVtKSB7XG4gICAgLy8gZmlyc3QgY2hlY2sgaWYgZWxlbSBpcyBjZWxsXG4gICAgdmFyIGNlbGwgPSB0aGlzLmdldENlbGwoZWxlbSk7XG4gICAgaWYgKGNlbGwpIHtcbiAgICAgIHJldHVybiBjZWxsO1xuICAgIH1cbiAgICAvLyB0cnkgdG8gZ2V0IHBhcmVudCBjZWxsIGVsZW1cbiAgICBlbGVtID0gdXRpbHMuZ2V0UGFyZW50KGVsZW0sICcuZmxpY2tpdHktc2xpZGVyID4gKicpO1xuICAgIHJldHVybiB0aGlzLmdldENlbGwoZWxlbSk7XG4gIH07XG5cbiAgLyoqXG4gICAqIGdldCBjZWxscyBhZGphY2VudCB0byBhIHNsaWRlXG4gICAqIEBwYXJhbSB7SW50ZWdlcn0gYWRqQ291bnQgLSBudW1iZXIgb2YgYWRqYWNlbnQgc2xpZGVzXG4gICAqIEBwYXJhbSB7SW50ZWdlcn0gaW5kZXggLSBpbmRleCBvZiBzbGlkZSB0byBzdGFydFxuICAgKiBAcmV0dXJucyB7QXJyYXl9IGNlbGxzIC0gYXJyYXkgb2YgRmxpY2tpdHkuQ2VsbHNcbiAgICovXG4gIHByb3RvLmdldEFkamFjZW50Q2VsbEVsZW1lbnRzID0gZnVuY3Rpb24gKGFkakNvdW50LCBpbmRleCkge1xuICAgIGlmICghYWRqQ291bnQpIHtcbiAgICAgIHJldHVybiB0aGlzLnNlbGVjdGVkU2xpZGUuZ2V0Q2VsbEVsZW1lbnRzKCk7XG4gICAgfVxuICAgIGluZGV4ID0gaW5kZXggPT09IHVuZGVmaW5lZCA/IHRoaXMuc2VsZWN0ZWRJbmRleCA6IGluZGV4O1xuICAgIHZhciBsZW4gPSB0aGlzLnNsaWRlcy5sZW5ndGg7XG4gICAgaWYgKDEgKyBhZGpDb3VudCAqIDIgPj0gbGVuKSB7XG4gICAgICByZXR1cm4gdGhpcy5nZXRDZWxsRWxlbWVudHMoKTtcbiAgICB9XG4gICAgdmFyIGNlbGxFbGVtcyA9IFtdO1xuICAgIGZvciAodmFyIGkgPSBpbmRleCAtIGFkakNvdW50OyBpIDw9IGluZGV4ICsgYWRqQ291bnQ7IGkrKykge1xuICAgICAgdmFyIHNsaWRlSW5kZXggPSB0aGlzLm9wdGlvbnMud3JhcEFyb3VuZCA/IHV0aWxzLm1vZHVsbyhpLCBsZW4pIDogaTtcbiAgICAgIHZhciBzbGlkZSA9IHRoaXMuc2xpZGVzW3NsaWRlSW5kZXhdO1xuICAgICAgaWYgKHNsaWRlKSB7XG4gICAgICAgIGNlbGxFbGVtcyA9IGNlbGxFbGVtcy5jb25jYXQoc2xpZGUuZ2V0Q2VsbEVsZW1lbnRzKCkpO1xuICAgICAgfVxuICAgIH1cbiAgICByZXR1cm4gY2VsbEVsZW1zO1xuICB9O1xuXG4gIC8qKlxuICAgKiBzZWxlY3Qgc2xpZGUgZnJvbSBudW1iZXIgb3IgY2VsbCBlbGVtZW50XG4gICAqIEBwYXJhbSB7W0VsZW1lbnQsIFN0cmluZywgTnVtYmVyXX0gc2VsZWN0b3IgLSBlbGVtZW50LCBzZWxlY3RvciBzdHJpbmcsIG9yIGluZGV4XG4gICAqIEByZXR1cm5zIHtGbGlja2l0eS5DZWxsfSAtIG1hdGNoaW5nIGNlbGxcbiAgICovXG4gIHByb3RvLnF1ZXJ5Q2VsbCA9IGZ1bmN0aW9uIChzZWxlY3Rvcikge1xuICAgIGlmICh0eXBlb2Ygc2VsZWN0b3IgPT0gJ251bWJlcicpIHtcbiAgICAgIC8vIHVzZSBudW1iZXIgYXMgaW5kZXhcbiAgICAgIHJldHVybiB0aGlzLmNlbGxzW3NlbGVjdG9yXTtcbiAgICB9XG4gICAgaWYgKHR5cGVvZiBzZWxlY3RvciA9PSAnc3RyaW5nJykge1xuICAgICAgLy8gZG8gbm90IHNlbGVjdCBpbnZhbGlkIHNlbGVjdG9ycyBmcm9tIGhhc2g6ICMxMjMsICMvLiAjNzkxXG4gICAgICBpZiAoc2VsZWN0b3IubWF0Y2goL15bIy5dP1tcXGQvXS8pKSB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIC8vIHVzZSBzdHJpbmcgYXMgc2VsZWN0b3IsIGdldCBlbGVtZW50XG4gICAgICBzZWxlY3RvciA9IHRoaXMuZWxlbWVudC5xdWVyeVNlbGVjdG9yKHNlbGVjdG9yKTtcbiAgICB9XG4gICAgLy8gZ2V0IGNlbGwgZnJvbSBlbGVtZW50XG4gICAgcmV0dXJuIHRoaXMuZ2V0Q2VsbChzZWxlY3Rvcik7XG4gIH07XG5cbiAgLy8gLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0gZXZlbnRzIC0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tIC8vXG5cbiAgcHJvdG8udWlDaGFuZ2UgPSBmdW5jdGlvbiAoKSB7XG4gICAgdGhpcy5lbWl0RXZlbnQoJ3VpQ2hhbmdlJyk7XG4gIH07XG5cbiAgLy8ga2VlcCBmb2N1cyBvbiBlbGVtZW50IHdoZW4gY2hpbGQgVUkgZWxlbWVudHMgYXJlIGNsaWNrZWRcbiAgcHJvdG8uY2hpbGRVSVBvaW50ZXJEb3duID0gZnVuY3Rpb24gKGV2ZW50KSB7XG4gICAgLy8gSEFDSyBpT1MgZG9lcyBub3QgYWxsb3cgdG91Y2ggZXZlbnRzIHRvIGJ1YmJsZSB1cD8hXG4gICAgaWYgKGV2ZW50LnR5cGUgIT0gJ3RvdWNoc3RhcnQnKSB7XG4gICAgICBldmVudC5wcmV2ZW50RGVmYXVsdCgpO1xuICAgIH1cbiAgICB0aGlzLmZvY3VzKCk7XG4gIH07XG5cbiAgLy8gLS0tLS0gcmVzaXplIC0tLS0tIC8vXG5cbiAgcHJvdG8ub25yZXNpemUgPSBmdW5jdGlvbiAoKSB7XG4gICAgdGhpcy53YXRjaENTUygpO1xuICAgIHRoaXMucmVzaXplKCk7XG4gIH07XG4gIHV0aWxzLmRlYm91bmNlTWV0aG9kKEZsaWNraXR5LCAnb25yZXNpemUnLCAxNTApO1xuICBwcm90by5yZXNpemUgPSBmdW5jdGlvbiAoKSB7XG4gICAgLy8gIzExNzcgZGlzYWJsZSByZXNpemUgYmVoYXZpb3Igd2hlbiBhbmltYXRpbmcgb3IgZHJhZ2dpbmcgZm9yIGlPUyAxNVxuICAgIGlmICghdGhpcy5pc0FjdGl2ZSB8fCB0aGlzLmlzQW5pbWF0aW5nIHx8IHRoaXMuaXNEcmFnZ2luZykge1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB0aGlzLmdldFNpemUoKTtcbiAgICAvLyB3cmFwIHZhbHVlc1xuICAgIGlmICh0aGlzLm9wdGlvbnMud3JhcEFyb3VuZCkge1xuICAgICAgdGhpcy54ID0gdXRpbHMubW9kdWxvKHRoaXMueCwgdGhpcy5zbGlkZWFibGVXaWR0aCk7XG4gICAgfVxuICAgIHRoaXMucG9zaXRpb25DZWxscygpO1xuICAgIHRoaXMuX2dldFdyYXBTaGlmdENlbGxzKCk7XG4gICAgdGhpcy5zZXRHYWxsZXJ5U2l6ZSgpO1xuICAgIHRoaXMuZW1pdEV2ZW50KCdyZXNpemUnKTtcbiAgICAvLyB1cGRhdGUgc2VsZWN0ZWQgaW5kZXggZm9yIGdyb3VwIHNsaWRlcywgaW5zdGFudFxuICAgIC8vIFRPRE86IHBvc2l0aW9uIGNhbiBiZSBsb3N0IGJldHdlZW4gZ3JvdXBzIG9mIHZhcmlvdXMgbnVtYmVyc1xuICAgIHZhciBzZWxlY3RlZEVsZW1lbnQgPSB0aGlzLnNlbGVjdGVkRWxlbWVudHMgJiYgdGhpcy5zZWxlY3RlZEVsZW1lbnRzWzBdO1xuICAgIHRoaXMuc2VsZWN0Q2VsbChzZWxlY3RlZEVsZW1lbnQsIGZhbHNlLCB0cnVlKTtcbiAgfTtcblxuICAvLyB3YXRjaGVzIHRoZSA6YWZ0ZXIgcHJvcGVydHksIGFjdGl2YXRlcy9kZWFjdGl2YXRlc1xuICBwcm90by53YXRjaENTUyA9IGZ1bmN0aW9uICgpIHtcbiAgICB2YXIgd2F0Y2hPcHRpb24gPSB0aGlzLm9wdGlvbnMud2F0Y2hDU1M7XG4gICAgaWYgKCF3YXRjaE9wdGlvbikge1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB2YXIgYWZ0ZXJDb250ZW50ID0gZ2V0Q29tcHV0ZWRTdHlsZSh0aGlzLmVsZW1lbnQsICc6YWZ0ZXInKS5jb250ZW50O1xuICAgIC8vIGFjdGl2YXRlIGlmIDphZnRlciB7IGNvbnRlbnQ6ICdmbGlja2l0eScgfVxuICAgIGlmIChhZnRlckNvbnRlbnQuaW5kZXhPZignZmxpY2tpdHknKSAhPSAtMSkge1xuICAgICAgdGhpcy5hY3RpdmF0ZSgpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmRlYWN0aXZhdGUoKTtcbiAgICB9XG4gIH07XG5cbiAgLy8gLS0tLS0ga2V5ZG93biAtLS0tLSAvL1xuXG4gIC8vIGdvIHByZXZpb3VzL25leHQgaWYgbGVmdC9yaWdodCBrZXlzIHByZXNzZWRcbiAgcHJvdG8ub25rZXlkb3duID0gZnVuY3Rpb24gKGV2ZW50KSB7XG4gICAgLy8gb25seSB3b3JrIGlmIGVsZW1lbnQgaXMgaW4gZm9jdXNcbiAgICB2YXIgaXNOb3RGb2N1c2VkID0gZG9jdW1lbnQuYWN0aXZlRWxlbWVudCAmJiBkb2N1bWVudC5hY3RpdmVFbGVtZW50ICE9IHRoaXMuZWxlbWVudDtcbiAgICBpZiAoIXRoaXMub3B0aW9ucy5hY2Nlc3NpYmlsaXR5IHx8IGlzTm90Rm9jdXNlZCkge1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB2YXIgaGFuZGxlciA9IEZsaWNraXR5LmtleWJvYXJkSGFuZGxlcnNbZXZlbnQua2V5Q29kZV07XG4gICAgaWYgKGhhbmRsZXIpIHtcbiAgICAgIGhhbmRsZXIuY2FsbCh0aGlzKTtcbiAgICB9XG4gIH07XG4gIEZsaWNraXR5LmtleWJvYXJkSGFuZGxlcnMgPSB7XG4gICAgLy8gbGVmdCBhcnJvd1xuICAgIDM3OiBmdW5jdGlvbiBfKCkge1xuICAgICAgdmFyIGxlZnRNZXRob2QgPSB0aGlzLm9wdGlvbnMucmlnaHRUb0xlZnQgPyAnbmV4dCcgOiAncHJldmlvdXMnO1xuICAgICAgdGhpcy51aUNoYW5nZSgpO1xuICAgICAgdGhpc1tsZWZ0TWV0aG9kXSgpO1xuICAgIH0sXG4gICAgLy8gcmlnaHQgYXJyb3dcbiAgICAzOTogZnVuY3Rpb24gXygpIHtcbiAgICAgIHZhciByaWdodE1ldGhvZCA9IHRoaXMub3B0aW9ucy5yaWdodFRvTGVmdCA/ICdwcmV2aW91cycgOiAnbmV4dCc7XG4gICAgICB0aGlzLnVpQ2hhbmdlKCk7XG4gICAgICB0aGlzW3JpZ2h0TWV0aG9kXSgpO1xuICAgIH1cbiAgfTtcblxuICAvLyAtLS0tLSBmb2N1cyAtLS0tLSAvL1xuXG4gIHByb3RvLmZvY3VzID0gZnVuY3Rpb24gKCkge1xuICAgIC8vIFRPRE8gcmVtb3ZlIHNjcm9sbFRvIG9uY2UgZm9jdXMgb3B0aW9ucyBnZXRzIG1vcmUgc3VwcG9ydFxuICAgIC8vIGh0dHBzOi8vZGV2ZWxvcGVyLm1vemlsbGEub3JnL2VuLVVTL2RvY3MvV2ViL0FQSS9IVE1MRWxlbWVudC9mb2N1cyAuLi5cbiAgICAvLyAgICAjQnJvd3Nlcl9jb21wYXRpYmlsaXR5XG4gICAgdmFyIHByZXZTY3JvbGxZID0gd2luZG93LnBhZ2VZT2Zmc2V0O1xuICAgIHRoaXMuZWxlbWVudC5mb2N1cyh7XG4gICAgICBwcmV2ZW50U2Nyb2xsOiB0cnVlXG4gICAgfSk7XG4gICAgLy8gaGFjayB0byBmaXggc2Nyb2xsIGp1bXAgYWZ0ZXIgZm9jdXMsICM3NlxuICAgIGlmICh3aW5kb3cucGFnZVlPZmZzZXQgIT0gcHJldlNjcm9sbFkpIHtcbiAgICAgIHdpbmRvdy5zY3JvbGxUbyh3aW5kb3cucGFnZVhPZmZzZXQsIHByZXZTY3JvbGxZKTtcbiAgICB9XG4gIH07XG5cbiAgLy8gLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0gZGVzdHJveSAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLSAvL1xuXG4gIC8vIGRlYWN0aXZhdGUgYWxsIEZsaWNraXR5IGZ1bmN0aW9uYWxpdHksIGJ1dCBrZWVwIHN0dWZmIGF2YWlsYWJsZVxuICBwcm90by5kZWFjdGl2YXRlID0gZnVuY3Rpb24gKCkge1xuICAgIGlmICghdGhpcy5pc0FjdGl2ZSkge1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB0aGlzLmVsZW1lbnQuY2xhc3NMaXN0LnJlbW92ZSgnZmxpY2tpdHktZW5hYmxlZCcpO1xuICAgIHRoaXMuZWxlbWVudC5jbGFzc0xpc3QucmVtb3ZlKCdmbGlja2l0eS1ydGwnKTtcbiAgICB0aGlzLnVuc2VsZWN0U2VsZWN0ZWRTbGlkZSgpO1xuICAgIC8vIGRlc3Ryb3kgY2VsbHNcbiAgICB0aGlzLmNlbGxzLmZvckVhY2goZnVuY3Rpb24gKGNlbGwpIHtcbiAgICAgIGNlbGwuZGVzdHJveSgpO1xuICAgIH0pO1xuICAgIHRoaXMuZWxlbWVudC5yZW1vdmVDaGlsZCh0aGlzLnZpZXdwb3J0KTtcbiAgICAvLyBtb3ZlIGNoaWxkIGVsZW1lbnRzIGJhY2sgaW50byBlbGVtZW50XG4gICAgbW92ZUVsZW1lbnRzKHRoaXMuc2xpZGVyLmNoaWxkcmVuLCB0aGlzLmVsZW1lbnQpO1xuICAgIGlmICh0aGlzLm9wdGlvbnMuYWNjZXNzaWJpbGl0eSkge1xuICAgICAgdGhpcy5lbGVtZW50LnJlbW92ZUF0dHJpYnV0ZSgndGFiSW5kZXgnKTtcbiAgICAgIHRoaXMuZWxlbWVudC5yZW1vdmVFdmVudExpc3RlbmVyKCdrZXlkb3duJywgdGhpcyk7XG4gICAgfVxuICAgIC8vIHNldCBmbGFnc1xuICAgIHRoaXMuaXNBY3RpdmUgPSBmYWxzZTtcbiAgICB0aGlzLmVtaXRFdmVudCgnZGVhY3RpdmF0ZScpO1xuICB9O1xuICBwcm90by5kZXN0cm95ID0gZnVuY3Rpb24gKCkge1xuICAgIHRoaXMuZGVhY3RpdmF0ZSgpO1xuICAgIHdpbmRvdy5yZW1vdmVFdmVudExpc3RlbmVyKCdyZXNpemUnLCB0aGlzKTtcbiAgICB0aGlzLmFsbE9mZigpO1xuICAgIHRoaXMuZW1pdEV2ZW50KCdkZXN0cm95Jyk7XG4gICAgaWYgKGpRdWVyeSAmJiB0aGlzLiRlbGVtZW50KSB7XG4gICAgICBqUXVlcnkucmVtb3ZlRGF0YSh0aGlzLmVsZW1lbnQsICdmbGlja2l0eScpO1xuICAgIH1cbiAgICBkZWxldGUgdGhpcy5lbGVtZW50LmZsaWNraXR5R1VJRDtcbiAgICBkZWxldGUgaW5zdGFuY2VzW3RoaXMuZ3VpZF07XG4gIH07XG5cbiAgLy8gLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0gcHJvdG90eXBlIC0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tIC8vXG5cbiAgdXRpbHMuZXh0ZW5kKHByb3RvLCBhbmltYXRlUHJvdG90eXBlKTtcblxuICAvLyAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLSBleHRyYXMgLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0gLy9cblxuICAvKipcbiAgICogZ2V0IEZsaWNraXR5IGluc3RhbmNlIGZyb20gZWxlbWVudFxuICAgKiBAcGFyYW0ge1tFbGVtZW50LCBTdHJpbmddfSBlbGVtIC0gZWxlbWVudCBvciBzZWxlY3RvciBzdHJpbmdcbiAgICogQHJldHVybnMge0ZsaWNraXR5fSAtIEZsaWNraXR5IGluc3RhbmNlXG4gICAqL1xuICBGbGlja2l0eS5kYXRhID0gZnVuY3Rpb24gKGVsZW0pIHtcbiAgICBlbGVtID0gdXRpbHMuZ2V0UXVlcnlFbGVtZW50KGVsZW0pO1xuICAgIHZhciBpZCA9IGVsZW0gJiYgZWxlbS5mbGlja2l0eUdVSUQ7XG4gICAgcmV0dXJuIGlkICYmIGluc3RhbmNlc1tpZF07XG4gIH07XG4gIHV0aWxzLmh0bWxJbml0KEZsaWNraXR5LCAnZmxpY2tpdHknKTtcbiAgaWYgKGpRdWVyeSAmJiBqUXVlcnkuYnJpZGdldCkge1xuICAgIGpRdWVyeS5icmlkZ2V0KCdmbGlja2l0eScsIEZsaWNraXR5KTtcbiAgfVxuXG4gIC8vIHNldCBpbnRlcm5hbCBqUXVlcnksIGZvciBXZWJwYWNrICsgalF1ZXJ5IHYzLCAjNDc4XG4gIEZsaWNraXR5LnNldEpRdWVyeSA9IGZ1bmN0aW9uIChqcSkge1xuICAgIGpRdWVyeSA9IGpxO1xuICB9O1xuICBGbGlja2l0eS5DZWxsID0gQ2VsbDtcbiAgRmxpY2tpdHkuU2xpZGUgPSBTbGlkZTtcbiAgcmV0dXJuIEZsaWNraXR5O1xufSk7XG5cbi8qIVxuICogVW5pcG9pbnRlciB2Mi40LjBcbiAqIGJhc2UgY2xhc3MgZm9yIGRvaW5nIG9uZSB0aGluZyB3aXRoIHBvaW50ZXIgZXZlbnRcbiAqIE1JVCBsaWNlbnNlXG4gKi9cblxuLypqc2hpbnQgYnJvd3NlcjogdHJ1ZSwgdW5kZWY6IHRydWUsIHVudXNlZDogdHJ1ZSwgc3RyaWN0OiB0cnVlICovXG5cbihmdW5jdGlvbiAod2luZG93LCBmYWN0b3J5KSB7XG4gIC8vIHVuaXZlcnNhbCBtb2R1bGUgZGVmaW5pdGlvblxuICAvKiBqc2hpbnQgc3RyaWN0OiBmYWxzZSAqLyAvKmdsb2JhbCBkZWZpbmUsIG1vZHVsZSwgcmVxdWlyZSAqL1xuICBpZiAodHlwZW9mIGRlZmluZSA9PSAnZnVuY3Rpb24nICYmIGRlZmluZS5hbWQpIHtcbiAgICAvLyBBTURcbiAgICBkZWZpbmUoJ3VuaXBvaW50ZXIvdW5pcG9pbnRlcicsIFsnZXYtZW1pdHRlci9ldi1lbWl0dGVyJ10sIGZ1bmN0aW9uIChFdkVtaXR0ZXIpIHtcbiAgICAgIHJldHVybiBmYWN0b3J5KHdpbmRvdywgRXZFbWl0dGVyKTtcbiAgICB9KTtcbiAgfSBlbHNlIGlmICgodHlwZW9mIG1vZHVsZSA9PT0gXCJ1bmRlZmluZWRcIiA/IFwidW5kZWZpbmVkXCIgOiBfdHlwZW9mKG1vZHVsZSkpID09ICdvYmplY3QnICYmIG1vZHVsZS5leHBvcnRzKSB7XG4gICAgLy8gQ29tbW9uSlNcbiAgICBtb2R1bGUuZXhwb3J0cyA9IGZhY3Rvcnkod2luZG93LCByZXF1aXJlKCdldi1lbWl0dGVyJykpO1xuICB9IGVsc2Uge1xuICAgIC8vIGJyb3dzZXIgZ2xvYmFsXG4gICAgd2luZG93LlVuaXBvaW50ZXIgPSBmYWN0b3J5KHdpbmRvdywgd2luZG93LkV2RW1pdHRlcik7XG4gIH1cbn0pKHdpbmRvdywgZnVuY3Rpb24gZmFjdG9yeSh3aW5kb3csIEV2RW1pdHRlcikge1xuICBmdW5jdGlvbiBub29wKCkge31cbiAgZnVuY3Rpb24gVW5pcG9pbnRlcigpIHt9XG5cbiAgLy8gaW5oZXJpdCBFdkVtaXR0ZXJcbiAgdmFyIHByb3RvID0gVW5pcG9pbnRlci5wcm90b3R5cGUgPSBPYmplY3QuY3JlYXRlKEV2RW1pdHRlci5wcm90b3R5cGUpO1xuICBwcm90by5iaW5kU3RhcnRFdmVudCA9IGZ1bmN0aW9uIChlbGVtKSB7XG4gICAgdGhpcy5fYmluZFN0YXJ0RXZlbnQoZWxlbSwgdHJ1ZSk7XG4gIH07XG4gIHByb3RvLnVuYmluZFN0YXJ0RXZlbnQgPSBmdW5jdGlvbiAoZWxlbSkge1xuICAgIHRoaXMuX2JpbmRTdGFydEV2ZW50KGVsZW0sIGZhbHNlKTtcbiAgfTtcblxuICAvKipcbiAgICogQWRkIG9yIHJlbW92ZSBzdGFydCBldmVudFxuICAgKiBAcGFyYW0ge0Jvb2xlYW59IGlzQWRkIC0gcmVtb3ZlIGlmIGZhbHNleVxuICAgKi9cbiAgcHJvdG8uX2JpbmRTdGFydEV2ZW50ID0gZnVuY3Rpb24gKGVsZW0sIGlzQWRkKSB7XG4gICAgLy8gbXVuZ2UgaXNBZGQsIGRlZmF1bHQgdG8gdHJ1ZVxuICAgIGlzQWRkID0gaXNBZGQgPT09IHVuZGVmaW5lZCA/IHRydWUgOiBpc0FkZDtcbiAgICB2YXIgYmluZE1ldGhvZCA9IGlzQWRkID8gJ2FkZEV2ZW50TGlzdGVuZXInIDogJ3JlbW92ZUV2ZW50TGlzdGVuZXInO1xuXG4gICAgLy8gZGVmYXVsdCB0byBtb3VzZSBldmVudHNcbiAgICB2YXIgc3RhcnRFdmVudCA9ICdtb3VzZWRvd24nO1xuICAgIGlmICgnb250b3VjaHN0YXJ0JyBpbiB3aW5kb3cpIHtcbiAgICAgIC8vIEhBQ0sgcHJlZmVyIFRvdWNoIEV2ZW50cyBhcyB5b3UgY2FuIHByZXZlbnREZWZhdWx0IG9uIHRvdWNoc3RhcnQgdG9cbiAgICAgIC8vIGRpc2FibGUgc2Nyb2xsIGluIGlPUyAmIG1vYmlsZSBDaHJvbWUgbWV0YWZpenp5L2ZsaWNraXR5IzExNzdcbiAgICAgIHN0YXJ0RXZlbnQgPSAndG91Y2hzdGFydCc7XG4gICAgfSBlbHNlIGlmICh3aW5kb3cuUG9pbnRlckV2ZW50KSB7XG4gICAgICAvLyBQb2ludGVyIEV2ZW50c1xuICAgICAgc3RhcnRFdmVudCA9ICdwb2ludGVyZG93bic7XG4gICAgfVxuICAgIGVsZW1bYmluZE1ldGhvZF0oc3RhcnRFdmVudCwgdGhpcyk7XG4gIH07XG5cbiAgLy8gdHJpZ2dlciBoYW5kbGVyIG1ldGhvZHMgZm9yIGV2ZW50c1xuICBwcm90by5oYW5kbGVFdmVudCA9IGZ1bmN0aW9uIChldmVudCkge1xuICAgIHZhciBtZXRob2QgPSAnb24nICsgZXZlbnQudHlwZTtcbiAgICBpZiAodGhpc1ttZXRob2RdKSB7XG4gICAgICB0aGlzW21ldGhvZF0oZXZlbnQpO1xuICAgIH1cbiAgfTtcblxuICAvLyByZXR1cm5zIHRoZSB0b3VjaCB0aGF0IHdlJ3JlIGtlZXBpbmcgdHJhY2sgb2ZcbiAgcHJvdG8uZ2V0VG91Y2ggPSBmdW5jdGlvbiAodG91Y2hlcykge1xuICAgIGZvciAodmFyIGkgPSAwOyBpIDwgdG91Y2hlcy5sZW5ndGg7IGkrKykge1xuICAgICAgdmFyIHRvdWNoID0gdG91Y2hlc1tpXTtcbiAgICAgIGlmICh0b3VjaC5pZGVudGlmaWVyID09IHRoaXMucG9pbnRlcklkZW50aWZpZXIpIHtcbiAgICAgICAgcmV0dXJuIHRvdWNoO1xuICAgICAgfVxuICAgIH1cbiAgfTtcblxuICAvLyAtLS0tLSBzdGFydCBldmVudCAtLS0tLSAvL1xuXG4gIHByb3RvLm9ubW91c2Vkb3duID0gZnVuY3Rpb24gKGV2ZW50KSB7XG4gICAgLy8gZGlzbWlzcyBjbGlja3MgZnJvbSByaWdodCBvciBtaWRkbGUgYnV0dG9uc1xuICAgIHZhciBidXR0b24gPSBldmVudC5idXR0b247XG4gICAgaWYgKGJ1dHRvbiAmJiBidXR0b24gIT09IDAgJiYgYnV0dG9uICE9PSAxKSB7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHRoaXMuX3BvaW50ZXJEb3duKGV2ZW50LCBldmVudCk7XG4gIH07XG4gIHByb3RvLm9udG91Y2hzdGFydCA9IGZ1bmN0aW9uIChldmVudCkge1xuICAgIHRoaXMuX3BvaW50ZXJEb3duKGV2ZW50LCBldmVudC5jaGFuZ2VkVG91Y2hlc1swXSk7XG4gIH07XG4gIHByb3RvLm9ucG9pbnRlcmRvd24gPSBmdW5jdGlvbiAoZXZlbnQpIHtcbiAgICB0aGlzLl9wb2ludGVyRG93bihldmVudCwgZXZlbnQpO1xuICB9O1xuXG4gIC8qKlxuICAgKiBwb2ludGVyIHN0YXJ0XG4gICAqIEBwYXJhbSB7RXZlbnR9IGV2ZW50XG4gICAqIEBwYXJhbSB7RXZlbnQgb3IgVG91Y2h9IHBvaW50ZXJcbiAgICovXG4gIHByb3RvLl9wb2ludGVyRG93biA9IGZ1bmN0aW9uIChldmVudCwgcG9pbnRlcikge1xuICAgIC8vIGRpc21pc3MgcmlnaHQgY2xpY2sgYW5kIG90aGVyIHBvaW50ZXJzXG4gICAgLy8gYnV0dG9uID0gMCBpcyBva2F5LCAxLTQgbm90XG4gICAgaWYgKGV2ZW50LmJ1dHRvbiB8fCB0aGlzLmlzUG9pbnRlckRvd24pIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgdGhpcy5pc1BvaW50ZXJEb3duID0gdHJ1ZTtcbiAgICAvLyBzYXZlIHBvaW50ZXIgaWRlbnRpZmllciB0byBtYXRjaCB1cCB0b3VjaCBldmVudHNcbiAgICB0aGlzLnBvaW50ZXJJZGVudGlmaWVyID0gcG9pbnRlci5wb2ludGVySWQgIT09IHVuZGVmaW5lZCA/XG4gICAgLy8gcG9pbnRlcklkIGZvciBwb2ludGVyIGV2ZW50cywgdG91Y2guaW5kZW50aWZpZXIgZm9yIHRvdWNoIGV2ZW50c1xuICAgIHBvaW50ZXIucG9pbnRlcklkIDogcG9pbnRlci5pZGVudGlmaWVyO1xuICAgIHRoaXMucG9pbnRlckRvd24oZXZlbnQsIHBvaW50ZXIpO1xuICB9O1xuICBwcm90by5wb2ludGVyRG93biA9IGZ1bmN0aW9uIChldmVudCwgcG9pbnRlcikge1xuICAgIHRoaXMuX2JpbmRQb3N0U3RhcnRFdmVudHMoZXZlbnQpO1xuICAgIHRoaXMuZW1pdEV2ZW50KCdwb2ludGVyRG93bicsIFtldmVudCwgcG9pbnRlcl0pO1xuICB9O1xuXG4gIC8vIGhhc2ggb2YgZXZlbnRzIHRvIGJlIGJvdW5kIGFmdGVyIHN0YXJ0IGV2ZW50XG4gIHZhciBwb3N0U3RhcnRFdmVudHMgPSB7XG4gICAgbW91c2Vkb3duOiBbJ21vdXNlbW92ZScsICdtb3VzZXVwJ10sXG4gICAgdG91Y2hzdGFydDogWyd0b3VjaG1vdmUnLCAndG91Y2hlbmQnLCAndG91Y2hjYW5jZWwnXSxcbiAgICBwb2ludGVyZG93bjogWydwb2ludGVybW92ZScsICdwb2ludGVydXAnLCAncG9pbnRlcmNhbmNlbCddXG4gIH07XG4gIHByb3RvLl9iaW5kUG9zdFN0YXJ0RXZlbnRzID0gZnVuY3Rpb24gKGV2ZW50KSB7XG4gICAgaWYgKCFldmVudCkge1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICAvLyBnZXQgcHJvcGVyIGV2ZW50cyB0byBtYXRjaCBzdGFydCBldmVudFxuICAgIHZhciBldmVudHMgPSBwb3N0U3RhcnRFdmVudHNbZXZlbnQudHlwZV07XG4gICAgLy8gYmluZCBldmVudHMgdG8gbm9kZVxuICAgIGV2ZW50cy5mb3JFYWNoKGZ1bmN0aW9uIChldmVudE5hbWUpIHtcbiAgICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKGV2ZW50TmFtZSwgdGhpcyk7XG4gICAgfSwgdGhpcyk7XG4gICAgLy8gc2F2ZSB0aGVzZSBhcmd1bWVudHNcbiAgICB0aGlzLl9ib3VuZFBvaW50ZXJFdmVudHMgPSBldmVudHM7XG4gIH07XG4gIHByb3RvLl91bmJpbmRQb3N0U3RhcnRFdmVudHMgPSBmdW5jdGlvbiAoKSB7XG4gICAgLy8gY2hlY2sgZm9yIF9ib3VuZEV2ZW50cywgaW4gY2FzZSBkcmFnRW5kIHRyaWdnZXJlZCB0d2ljZSAob2xkIElFOCBidWcpXG4gICAgaWYgKCF0aGlzLl9ib3VuZFBvaW50ZXJFdmVudHMpIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgdGhpcy5fYm91bmRQb2ludGVyRXZlbnRzLmZvckVhY2goZnVuY3Rpb24gKGV2ZW50TmFtZSkge1xuICAgICAgd2luZG93LnJlbW92ZUV2ZW50TGlzdGVuZXIoZXZlbnROYW1lLCB0aGlzKTtcbiAgICB9LCB0aGlzKTtcbiAgICBkZWxldGUgdGhpcy5fYm91bmRQb2ludGVyRXZlbnRzO1xuICB9O1xuXG4gIC8vIC0tLS0tIG1vdmUgZXZlbnQgLS0tLS0gLy9cblxuICBwcm90by5vbm1vdXNlbW92ZSA9IGZ1bmN0aW9uIChldmVudCkge1xuICAgIHRoaXMuX3BvaW50ZXJNb3ZlKGV2ZW50LCBldmVudCk7XG4gIH07XG4gIHByb3RvLm9ucG9pbnRlcm1vdmUgPSBmdW5jdGlvbiAoZXZlbnQpIHtcbiAgICBpZiAoZXZlbnQucG9pbnRlcklkID09IHRoaXMucG9pbnRlcklkZW50aWZpZXIpIHtcbiAgICAgIHRoaXMuX3BvaW50ZXJNb3ZlKGV2ZW50LCBldmVudCk7XG4gICAgfVxuICB9O1xuICBwcm90by5vbnRvdWNobW92ZSA9IGZ1bmN0aW9uIChldmVudCkge1xuICAgIHZhciB0b3VjaCA9IHRoaXMuZ2V0VG91Y2goZXZlbnQuY2hhbmdlZFRvdWNoZXMpO1xuICAgIGlmICh0b3VjaCkge1xuICAgICAgdGhpcy5fcG9pbnRlck1vdmUoZXZlbnQsIHRvdWNoKTtcbiAgICB9XG4gIH07XG5cbiAgLyoqXG4gICAqIHBvaW50ZXIgbW92ZVxuICAgKiBAcGFyYW0ge0V2ZW50fSBldmVudFxuICAgKiBAcGFyYW0ge0V2ZW50IG9yIFRvdWNofSBwb2ludGVyXG4gICAqIEBwcml2YXRlXG4gICAqL1xuICBwcm90by5fcG9pbnRlck1vdmUgPSBmdW5jdGlvbiAoZXZlbnQsIHBvaW50ZXIpIHtcbiAgICB0aGlzLnBvaW50ZXJNb3ZlKGV2ZW50LCBwb2ludGVyKTtcbiAgfTtcblxuICAvLyBwdWJsaWNcbiAgcHJvdG8ucG9pbnRlck1vdmUgPSBmdW5jdGlvbiAoZXZlbnQsIHBvaW50ZXIpIHtcbiAgICB0aGlzLmVtaXRFdmVudCgncG9pbnRlck1vdmUnLCBbZXZlbnQsIHBvaW50ZXJdKTtcbiAgfTtcblxuICAvLyAtLS0tLSBlbmQgZXZlbnQgLS0tLS0gLy9cblxuICBwcm90by5vbm1vdXNldXAgPSBmdW5jdGlvbiAoZXZlbnQpIHtcbiAgICB0aGlzLl9wb2ludGVyVXAoZXZlbnQsIGV2ZW50KTtcbiAgfTtcbiAgcHJvdG8ub25wb2ludGVydXAgPSBmdW5jdGlvbiAoZXZlbnQpIHtcbiAgICBpZiAoZXZlbnQucG9pbnRlcklkID09IHRoaXMucG9pbnRlcklkZW50aWZpZXIpIHtcbiAgICAgIHRoaXMuX3BvaW50ZXJVcChldmVudCwgZXZlbnQpO1xuICAgIH1cbiAgfTtcbiAgcHJvdG8ub250b3VjaGVuZCA9IGZ1bmN0aW9uIChldmVudCkge1xuICAgIHZhciB0b3VjaCA9IHRoaXMuZ2V0VG91Y2goZXZlbnQuY2hhbmdlZFRvdWNoZXMpO1xuICAgIGlmICh0b3VjaCkge1xuICAgICAgdGhpcy5fcG9pbnRlclVwKGV2ZW50LCB0b3VjaCk7XG4gICAgfVxuICB9O1xuXG4gIC8qKlxuICAgKiBwb2ludGVyIHVwXG4gICAqIEBwYXJhbSB7RXZlbnR9IGV2ZW50XG4gICAqIEBwYXJhbSB7RXZlbnQgb3IgVG91Y2h9IHBvaW50ZXJcbiAgICogQHByaXZhdGVcbiAgICovXG4gIHByb3RvLl9wb2ludGVyVXAgPSBmdW5jdGlvbiAoZXZlbnQsIHBvaW50ZXIpIHtcbiAgICB0aGlzLl9wb2ludGVyRG9uZSgpO1xuICAgIHRoaXMucG9pbnRlclVwKGV2ZW50LCBwb2ludGVyKTtcbiAgfTtcblxuICAvLyBwdWJsaWNcbiAgcHJvdG8ucG9pbnRlclVwID0gZnVuY3Rpb24gKGV2ZW50LCBwb2ludGVyKSB7XG4gICAgdGhpcy5lbWl0RXZlbnQoJ3BvaW50ZXJVcCcsIFtldmVudCwgcG9pbnRlcl0pO1xuICB9O1xuXG4gIC8vIC0tLS0tIHBvaW50ZXIgZG9uZSAtLS0tLSAvL1xuXG4gIC8vIHRyaWdnZXJlZCBvbiBwb2ludGVyIHVwICYgcG9pbnRlciBjYW5jZWxcbiAgcHJvdG8uX3BvaW50ZXJEb25lID0gZnVuY3Rpb24gKCkge1xuICAgIHRoaXMuX3BvaW50ZXJSZXNldCgpO1xuICAgIHRoaXMuX3VuYmluZFBvc3RTdGFydEV2ZW50cygpO1xuICAgIHRoaXMucG9pbnRlckRvbmUoKTtcbiAgfTtcbiAgcHJvdG8uX3BvaW50ZXJSZXNldCA9IGZ1bmN0aW9uICgpIHtcbiAgICAvLyByZXNldCBwcm9wZXJ0aWVzXG4gICAgdGhpcy5pc1BvaW50ZXJEb3duID0gZmFsc2U7XG4gICAgZGVsZXRlIHRoaXMucG9pbnRlcklkZW50aWZpZXI7XG4gIH07XG4gIHByb3RvLnBvaW50ZXJEb25lID0gbm9vcDtcblxuICAvLyAtLS0tLSBwb2ludGVyIGNhbmNlbCAtLS0tLSAvL1xuXG4gIHByb3RvLm9ucG9pbnRlcmNhbmNlbCA9IGZ1bmN0aW9uIChldmVudCkge1xuICAgIGlmIChldmVudC5wb2ludGVySWQgPT0gdGhpcy5wb2ludGVySWRlbnRpZmllcikge1xuICAgICAgdGhpcy5fcG9pbnRlckNhbmNlbChldmVudCwgZXZlbnQpO1xuICAgIH1cbiAgfTtcbiAgcHJvdG8ub250b3VjaGNhbmNlbCA9IGZ1bmN0aW9uIChldmVudCkge1xuICAgIHZhciB0b3VjaCA9IHRoaXMuZ2V0VG91Y2goZXZlbnQuY2hhbmdlZFRvdWNoZXMpO1xuICAgIGlmICh0b3VjaCkge1xuICAgICAgdGhpcy5fcG9pbnRlckNhbmNlbChldmVudCwgdG91Y2gpO1xuICAgIH1cbiAgfTtcblxuICAvKipcbiAgICogcG9pbnRlciBjYW5jZWxcbiAgICogQHBhcmFtIHtFdmVudH0gZXZlbnRcbiAgICogQHBhcmFtIHtFdmVudCBvciBUb3VjaH0gcG9pbnRlclxuICAgKiBAcHJpdmF0ZVxuICAgKi9cbiAgcHJvdG8uX3BvaW50ZXJDYW5jZWwgPSBmdW5jdGlvbiAoZXZlbnQsIHBvaW50ZXIpIHtcbiAgICB0aGlzLl9wb2ludGVyRG9uZSgpO1xuICAgIHRoaXMucG9pbnRlckNhbmNlbChldmVudCwgcG9pbnRlcik7XG4gIH07XG5cbiAgLy8gcHVibGljXG4gIHByb3RvLnBvaW50ZXJDYW5jZWwgPSBmdW5jdGlvbiAoZXZlbnQsIHBvaW50ZXIpIHtcbiAgICB0aGlzLmVtaXRFdmVudCgncG9pbnRlckNhbmNlbCcsIFtldmVudCwgcG9pbnRlcl0pO1xuICB9O1xuXG4gIC8vIC0tLS0tICAtLS0tLSAvL1xuXG4gIC8vIHV0aWxpdHkgZnVuY3Rpb24gZm9yIGdldHRpbmcgeC95IGNvb3JkcyBmcm9tIGV2ZW50XG4gIFVuaXBvaW50ZXIuZ2V0UG9pbnRlclBvaW50ID0gZnVuY3Rpb24gKHBvaW50ZXIpIHtcbiAgICByZXR1cm4ge1xuICAgICAgeDogcG9pbnRlci5wYWdlWCxcbiAgICAgIHk6IHBvaW50ZXIucGFnZVlcbiAgICB9O1xuICB9O1xuXG4gIC8vIC0tLS0tICAtLS0tLSAvL1xuXG4gIHJldHVybiBVbmlwb2ludGVyO1xufSk7XG5cbi8qIVxuICogVW5pZHJhZ2dlciB2Mi40LjBcbiAqIERyYWdnYWJsZSBiYXNlIGNsYXNzXG4gKiBNSVQgbGljZW5zZVxuICovXG5cbi8qanNoaW50IGJyb3dzZXI6IHRydWUsIHVudXNlZDogdHJ1ZSwgdW5kZWY6IHRydWUsIHN0cmljdDogdHJ1ZSAqL1xuXG4oZnVuY3Rpb24gKHdpbmRvdywgZmFjdG9yeSkge1xuICAvLyB1bml2ZXJzYWwgbW9kdWxlIGRlZmluaXRpb25cbiAgLypqc2hpbnQgc3RyaWN0OiBmYWxzZSAqLyAvKmdsb2JhbHMgZGVmaW5lLCBtb2R1bGUsIHJlcXVpcmUgKi9cblxuICBpZiAodHlwZW9mIGRlZmluZSA9PSAnZnVuY3Rpb24nICYmIGRlZmluZS5hbWQpIHtcbiAgICAvLyBBTURcbiAgICBkZWZpbmUoJ3VuaWRyYWdnZXIvdW5pZHJhZ2dlcicsIFsndW5pcG9pbnRlci91bmlwb2ludGVyJ10sIGZ1bmN0aW9uIChVbmlwb2ludGVyKSB7XG4gICAgICByZXR1cm4gZmFjdG9yeSh3aW5kb3csIFVuaXBvaW50ZXIpO1xuICAgIH0pO1xuICB9IGVsc2UgaWYgKCh0eXBlb2YgbW9kdWxlID09PSBcInVuZGVmaW5lZFwiID8gXCJ1bmRlZmluZWRcIiA6IF90eXBlb2YobW9kdWxlKSkgPT0gJ29iamVjdCcgJiYgbW9kdWxlLmV4cG9ydHMpIHtcbiAgICAvLyBDb21tb25KU1xuICAgIG1vZHVsZS5leHBvcnRzID0gZmFjdG9yeSh3aW5kb3csIHJlcXVpcmUoJ3VuaXBvaW50ZXInKSk7XG4gIH0gZWxzZSB7XG4gICAgLy8gYnJvd3NlciBnbG9iYWxcbiAgICB3aW5kb3cuVW5pZHJhZ2dlciA9IGZhY3Rvcnkod2luZG93LCB3aW5kb3cuVW5pcG9pbnRlcik7XG4gIH1cbn0pKHdpbmRvdywgZnVuY3Rpb24gZmFjdG9yeSh3aW5kb3csIFVuaXBvaW50ZXIpIHtcbiAgLy8gLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0gVW5pZHJhZ2dlciAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLSAvL1xuXG4gIGZ1bmN0aW9uIFVuaWRyYWdnZXIoKSB7fVxuXG4gIC8vIGluaGVyaXQgVW5pcG9pbnRlciAmIEV2RW1pdHRlclxuICB2YXIgcHJvdG8gPSBVbmlkcmFnZ2VyLnByb3RvdHlwZSA9IE9iamVjdC5jcmVhdGUoVW5pcG9pbnRlci5wcm90b3R5cGUpO1xuXG4gIC8vIC0tLS0tIGJpbmQgc3RhcnQgLS0tLS0gLy9cblxuICBwcm90by5iaW5kSGFuZGxlcyA9IGZ1bmN0aW9uICgpIHtcbiAgICB0aGlzLl9iaW5kSGFuZGxlcyh0cnVlKTtcbiAgfTtcbiAgcHJvdG8udW5iaW5kSGFuZGxlcyA9IGZ1bmN0aW9uICgpIHtcbiAgICB0aGlzLl9iaW5kSGFuZGxlcyhmYWxzZSk7XG4gIH07XG5cbiAgLyoqXG4gICAqIEFkZCBvciByZW1vdmUgc3RhcnQgZXZlbnRcbiAgICogQHBhcmFtIHtCb29sZWFufSBpc0FkZFxuICAgKi9cbiAgcHJvdG8uX2JpbmRIYW5kbGVzID0gZnVuY3Rpb24gKGlzQWRkKSB7XG4gICAgLy8gbXVuZ2UgaXNBZGQsIGRlZmF1bHQgdG8gdHJ1ZVxuICAgIGlzQWRkID0gaXNBZGQgPT09IHVuZGVmaW5lZCA/IHRydWUgOiBpc0FkZDtcbiAgICAvLyBiaW5kIGVhY2ggaGFuZGxlXG4gICAgdmFyIGJpbmRNZXRob2QgPSBpc0FkZCA/ICdhZGRFdmVudExpc3RlbmVyJyA6ICdyZW1vdmVFdmVudExpc3RlbmVyJztcbiAgICB2YXIgdG91Y2hBY3Rpb24gPSBpc0FkZCA/IHRoaXMuX3RvdWNoQWN0aW9uVmFsdWUgOiAnJztcbiAgICBmb3IgKHZhciBpID0gMDsgaSA8IHRoaXMuaGFuZGxlcy5sZW5ndGg7IGkrKykge1xuICAgICAgdmFyIGhhbmRsZSA9IHRoaXMuaGFuZGxlc1tpXTtcbiAgICAgIHRoaXMuX2JpbmRTdGFydEV2ZW50KGhhbmRsZSwgaXNBZGQpO1xuICAgICAgaGFuZGxlW2JpbmRNZXRob2RdKCdjbGljaycsIHRoaXMpO1xuICAgICAgLy8gdG91Y2gtYWN0aW9uOiBub25lIHRvIG92ZXJyaWRlIGJyb3dzZXIgdG91Y2ggZ2VzdHVyZXMuIG1ldGFmaXp6eS9mbGlja2l0eSM1NDBcbiAgICAgIGlmICh3aW5kb3cuUG9pbnRlckV2ZW50KSB7XG4gICAgICAgIGhhbmRsZS5zdHlsZS50b3VjaEFjdGlvbiA9IHRvdWNoQWN0aW9uO1xuICAgICAgfVxuICAgIH1cbiAgfTtcblxuICAvLyBwcm90b3R5cGUgc28gaXQgY2FuIGJlIG92ZXJ3cml0ZWFibGUgYnkgRmxpY2tpdHlcbiAgcHJvdG8uX3RvdWNoQWN0aW9uVmFsdWUgPSAnbm9uZSc7XG5cbiAgLy8gLS0tLS0gc3RhcnQgZXZlbnQgLS0tLS0gLy9cblxuICAvKipcbiAgICogcG9pbnRlciBzdGFydFxuICAgKiBAcGFyYW0ge0V2ZW50fSBldmVudFxuICAgKiBAcGFyYW0ge0V2ZW50IG9yIFRvdWNofSBwb2ludGVyXG4gICAqL1xuICBwcm90by5wb2ludGVyRG93biA9IGZ1bmN0aW9uIChldmVudCwgcG9pbnRlcikge1xuICAgIHZhciBpc09rYXkgPSB0aGlzLm9rYXlQb2ludGVyRG93bihldmVudCk7XG4gICAgaWYgKCFpc09rYXkpIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgLy8gdHJhY2sgc3RhcnQgZXZlbnQgcG9zaXRpb25cbiAgICAvLyBTYWZhcmkgOSBvdmVycmlkZXMgcGFnZVggYW5kIHBhZ2VZLiBUaGVzZSB2YWx1ZXMgbmVlZHMgdG8gYmUgY29waWVkLiBmbGlja2l0eSM4NDJcbiAgICB0aGlzLnBvaW50ZXJEb3duUG9pbnRlciA9IHtcbiAgICAgIHBhZ2VYOiBwb2ludGVyLnBhZ2VYLFxuICAgICAgcGFnZVk6IHBvaW50ZXIucGFnZVlcbiAgICB9O1xuICAgIGV2ZW50LnByZXZlbnREZWZhdWx0KCk7XG4gICAgdGhpcy5wb2ludGVyRG93bkJsdXIoKTtcbiAgICAvLyBiaW5kIG1vdmUgYW5kIGVuZCBldmVudHNcbiAgICB0aGlzLl9iaW5kUG9zdFN0YXJ0RXZlbnRzKGV2ZW50KTtcbiAgICB0aGlzLmVtaXRFdmVudCgncG9pbnRlckRvd24nLCBbZXZlbnQsIHBvaW50ZXJdKTtcbiAgfTtcblxuICAvLyBub2RlcyB0aGF0IGhhdmUgdGV4dCBmaWVsZHNcbiAgdmFyIGN1cnNvck5vZGVzID0ge1xuICAgIFRFWFRBUkVBOiB0cnVlLFxuICAgIElOUFVUOiB0cnVlLFxuICAgIFNFTEVDVDogdHJ1ZSxcbiAgICBPUFRJT046IHRydWVcbiAgfTtcblxuICAvLyBpbnB1dCB0eXBlcyB0aGF0IGRvIG5vdCBoYXZlIHRleHQgZmllbGRzXG4gIHZhciBjbGlja1R5cGVzID0ge1xuICAgIHJhZGlvOiB0cnVlLFxuICAgIGNoZWNrYm94OiB0cnVlLFxuICAgIGJ1dHRvbjogdHJ1ZSxcbiAgICBzdWJtaXQ6IHRydWUsXG4gICAgaW1hZ2U6IHRydWUsXG4gICAgZmlsZTogdHJ1ZVxuICB9O1xuXG4gIC8vIGRpc21pc3MgaW5wdXRzIHdpdGggdGV4dCBmaWVsZHMuIGZsaWNraXR5IzQwMywgZmxpY2tpdHkjNDA0XG4gIHByb3RvLm9rYXlQb2ludGVyRG93biA9IGZ1bmN0aW9uIChldmVudCkge1xuICAgIHZhciBpc0N1cnNvck5vZGUgPSBjdXJzb3JOb2Rlc1tldmVudC50YXJnZXQubm9kZU5hbWVdO1xuICAgIHZhciBpc0NsaWNrVHlwZSA9IGNsaWNrVHlwZXNbZXZlbnQudGFyZ2V0LnR5cGVdO1xuICAgIHZhciBpc09rYXkgPSAhaXNDdXJzb3JOb2RlIHx8IGlzQ2xpY2tUeXBlO1xuICAgIGlmICghaXNPa2F5KSB7XG4gICAgICB0aGlzLl9wb2ludGVyUmVzZXQoKTtcbiAgICB9XG4gICAgcmV0dXJuIGlzT2theTtcbiAgfTtcblxuICAvLyBrbHVkZ2UgdG8gYmx1ciBwcmV2aW91c2x5IGZvY3VzZWQgaW5wdXRcbiAgcHJvdG8ucG9pbnRlckRvd25CbHVyID0gZnVuY3Rpb24gKCkge1xuICAgIHZhciBmb2N1c2VkID0gZG9jdW1lbnQuYWN0aXZlRWxlbWVudDtcbiAgICAvLyBkbyBub3QgYmx1ciBib2R5IGZvciBJRTEwLCBtZXRhZml6enkvZmxpY2tpdHkjMTE3XG4gICAgdmFyIGNhbkJsdXIgPSBmb2N1c2VkICYmIGZvY3VzZWQuYmx1ciAmJiBmb2N1c2VkICE9IGRvY3VtZW50LmJvZHk7XG4gICAgaWYgKGNhbkJsdXIpIHtcbiAgICAgIGZvY3VzZWQuYmx1cigpO1xuICAgIH1cbiAgfTtcblxuICAvLyAtLS0tLSBtb3ZlIGV2ZW50IC0tLS0tIC8vXG5cbiAgLyoqXG4gICAqIGRyYWcgbW92ZVxuICAgKiBAcGFyYW0ge0V2ZW50fSBldmVudFxuICAgKiBAcGFyYW0ge0V2ZW50IG9yIFRvdWNofSBwb2ludGVyXG4gICAqL1xuICBwcm90by5wb2ludGVyTW92ZSA9IGZ1bmN0aW9uIChldmVudCwgcG9pbnRlcikge1xuICAgIHZhciBtb3ZlVmVjdG9yID0gdGhpcy5fZHJhZ1BvaW50ZXJNb3ZlKGV2ZW50LCBwb2ludGVyKTtcbiAgICB0aGlzLmVtaXRFdmVudCgncG9pbnRlck1vdmUnLCBbZXZlbnQsIHBvaW50ZXIsIG1vdmVWZWN0b3JdKTtcbiAgICB0aGlzLl9kcmFnTW92ZShldmVudCwgcG9pbnRlciwgbW92ZVZlY3Rvcik7XG4gIH07XG5cbiAgLy8gYmFzZSBwb2ludGVyIG1vdmUgbG9naWNcbiAgcHJvdG8uX2RyYWdQb2ludGVyTW92ZSA9IGZ1bmN0aW9uIChldmVudCwgcG9pbnRlcikge1xuICAgIHZhciBtb3ZlVmVjdG9yID0ge1xuICAgICAgeDogcG9pbnRlci5wYWdlWCAtIHRoaXMucG9pbnRlckRvd25Qb2ludGVyLnBhZ2VYLFxuICAgICAgeTogcG9pbnRlci5wYWdlWSAtIHRoaXMucG9pbnRlckRvd25Qb2ludGVyLnBhZ2VZXG4gICAgfTtcbiAgICAvLyBzdGFydCBkcmFnIGlmIHBvaW50ZXIgaGFzIG1vdmVkIGZhciBlbm91Z2ggdG8gc3RhcnQgZHJhZ1xuICAgIGlmICghdGhpcy5pc0RyYWdnaW5nICYmIHRoaXMuaGFzRHJhZ1N0YXJ0ZWQobW92ZVZlY3RvcikpIHtcbiAgICAgIHRoaXMuX2RyYWdTdGFydChldmVudCwgcG9pbnRlcik7XG4gICAgfVxuICAgIHJldHVybiBtb3ZlVmVjdG9yO1xuICB9O1xuXG4gIC8vIGNvbmRpdGlvbiBpZiBwb2ludGVyIGhhcyBtb3ZlZCBmYXIgZW5vdWdoIHRvIHN0YXJ0IGRyYWdcbiAgcHJvdG8uaGFzRHJhZ1N0YXJ0ZWQgPSBmdW5jdGlvbiAobW92ZVZlY3Rvcikge1xuICAgIHJldHVybiBNYXRoLmFicyhtb3ZlVmVjdG9yLngpID4gMyB8fCBNYXRoLmFicyhtb3ZlVmVjdG9yLnkpID4gMztcbiAgfTtcblxuICAvLyAtLS0tLSBlbmQgZXZlbnQgLS0tLS0gLy9cblxuICAvKipcbiAgICogcG9pbnRlciB1cFxuICAgKiBAcGFyYW0ge0V2ZW50fSBldmVudFxuICAgKiBAcGFyYW0ge0V2ZW50IG9yIFRvdWNofSBwb2ludGVyXG4gICAqL1xuICBwcm90by5wb2ludGVyVXAgPSBmdW5jdGlvbiAoZXZlbnQsIHBvaW50ZXIpIHtcbiAgICB0aGlzLmVtaXRFdmVudCgncG9pbnRlclVwJywgW2V2ZW50LCBwb2ludGVyXSk7XG4gICAgdGhpcy5fZHJhZ1BvaW50ZXJVcChldmVudCwgcG9pbnRlcik7XG4gIH07XG4gIHByb3RvLl9kcmFnUG9pbnRlclVwID0gZnVuY3Rpb24gKGV2ZW50LCBwb2ludGVyKSB7XG4gICAgaWYgKHRoaXMuaXNEcmFnZ2luZykge1xuICAgICAgdGhpcy5fZHJhZ0VuZChldmVudCwgcG9pbnRlcik7XG4gICAgfSBlbHNlIHtcbiAgICAgIC8vIHBvaW50ZXIgZGlkbid0IG1vdmUgZW5vdWdoIGZvciBkcmFnIHRvIHN0YXJ0XG4gICAgICB0aGlzLl9zdGF0aWNDbGljayhldmVudCwgcG9pbnRlcik7XG4gICAgfVxuICB9O1xuXG4gIC8vIC0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tIGRyYWcgLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0gLy9cblxuICAvLyBkcmFnU3RhcnRcbiAgcHJvdG8uX2RyYWdTdGFydCA9IGZ1bmN0aW9uIChldmVudCwgcG9pbnRlcikge1xuICAgIHRoaXMuaXNEcmFnZ2luZyA9IHRydWU7XG4gICAgLy8gcHJldmVudCBjbGlja3NcbiAgICB0aGlzLmlzUHJldmVudGluZ0NsaWNrcyA9IHRydWU7XG4gICAgdGhpcy5kcmFnU3RhcnQoZXZlbnQsIHBvaW50ZXIpO1xuICB9O1xuICBwcm90by5kcmFnU3RhcnQgPSBmdW5jdGlvbiAoZXZlbnQsIHBvaW50ZXIpIHtcbiAgICB0aGlzLmVtaXRFdmVudCgnZHJhZ1N0YXJ0JywgW2V2ZW50LCBwb2ludGVyXSk7XG4gIH07XG5cbiAgLy8gZHJhZ01vdmVcbiAgcHJvdG8uX2RyYWdNb3ZlID0gZnVuY3Rpb24gKGV2ZW50LCBwb2ludGVyLCBtb3ZlVmVjdG9yKSB7XG4gICAgLy8gZG8gbm90IGRyYWcgaWYgbm90IGRyYWdnaW5nIHlldFxuICAgIGlmICghdGhpcy5pc0RyYWdnaW5nKSB7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHRoaXMuZHJhZ01vdmUoZXZlbnQsIHBvaW50ZXIsIG1vdmVWZWN0b3IpO1xuICB9O1xuICBwcm90by5kcmFnTW92ZSA9IGZ1bmN0aW9uIChldmVudCwgcG9pbnRlciwgbW92ZVZlY3Rvcikge1xuICAgIGV2ZW50LnByZXZlbnREZWZhdWx0KCk7XG4gICAgdGhpcy5lbWl0RXZlbnQoJ2RyYWdNb3ZlJywgW2V2ZW50LCBwb2ludGVyLCBtb3ZlVmVjdG9yXSk7XG4gIH07XG5cbiAgLy8gZHJhZ0VuZFxuICBwcm90by5fZHJhZ0VuZCA9IGZ1bmN0aW9uIChldmVudCwgcG9pbnRlcikge1xuICAgIC8vIHNldCBmbGFnc1xuICAgIHRoaXMuaXNEcmFnZ2luZyA9IGZhbHNlO1xuICAgIC8vIHJlLWVuYWJsZSBjbGlja2luZyBhc3luY1xuICAgIHNldFRpbWVvdXQoZnVuY3Rpb24gKCkge1xuICAgICAgZGVsZXRlIHRoaXMuaXNQcmV2ZW50aW5nQ2xpY2tzO1xuICAgIH0uYmluZCh0aGlzKSk7XG4gICAgdGhpcy5kcmFnRW5kKGV2ZW50LCBwb2ludGVyKTtcbiAgfTtcbiAgcHJvdG8uZHJhZ0VuZCA9IGZ1bmN0aW9uIChldmVudCwgcG9pbnRlcikge1xuICAgIHRoaXMuZW1pdEV2ZW50KCdkcmFnRW5kJywgW2V2ZW50LCBwb2ludGVyXSk7XG4gIH07XG5cbiAgLy8gLS0tLS0gb25jbGljayAtLS0tLSAvL1xuXG4gIC8vIGhhbmRsZSBhbGwgY2xpY2tzIGFuZCBwcmV2ZW50IGNsaWNrcyB3aGVuIGRyYWdnaW5nXG4gIHByb3RvLm9uY2xpY2sgPSBmdW5jdGlvbiAoZXZlbnQpIHtcbiAgICBpZiAodGhpcy5pc1ByZXZlbnRpbmdDbGlja3MpIHtcbiAgICAgIGV2ZW50LnByZXZlbnREZWZhdWx0KCk7XG4gICAgfVxuICB9O1xuXG4gIC8vIC0tLS0tIHN0YXRpY0NsaWNrIC0tLS0tIC8vXG5cbiAgLy8gdHJpZ2dlcmVkIGFmdGVyIHBvaW50ZXIgZG93biAmIHVwIHdpdGggbm8vdGlueSBtb3ZlbWVudFxuICBwcm90by5fc3RhdGljQ2xpY2sgPSBmdW5jdGlvbiAoZXZlbnQsIHBvaW50ZXIpIHtcbiAgICAvLyBpZ25vcmUgZW11bGF0ZWQgbW91c2UgdXAgY2xpY2tzXG4gICAgaWYgKHRoaXMuaXNJZ25vcmluZ01vdXNlVXAgJiYgZXZlbnQudHlwZSA9PSAnbW91c2V1cCcpIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgdGhpcy5zdGF0aWNDbGljayhldmVudCwgcG9pbnRlcik7XG5cbiAgICAvLyBzZXQgZmxhZyBmb3IgZW11bGF0ZWQgY2xpY2tzIDMwMG1zIGFmdGVyIHRvdWNoZW5kXG4gICAgaWYgKGV2ZW50LnR5cGUgIT0gJ21vdXNldXAnKSB7XG4gICAgICB0aGlzLmlzSWdub3JpbmdNb3VzZVVwID0gdHJ1ZTtcbiAgICAgIC8vIHJlc2V0IGZsYWcgYWZ0ZXIgMzAwbXNcbiAgICAgIHNldFRpbWVvdXQoZnVuY3Rpb24gKCkge1xuICAgICAgICBkZWxldGUgdGhpcy5pc0lnbm9yaW5nTW91c2VVcDtcbiAgICAgIH0uYmluZCh0aGlzKSwgNDAwKTtcbiAgICB9XG4gIH07XG4gIHByb3RvLnN0YXRpY0NsaWNrID0gZnVuY3Rpb24gKGV2ZW50LCBwb2ludGVyKSB7XG4gICAgdGhpcy5lbWl0RXZlbnQoJ3N0YXRpY0NsaWNrJywgW2V2ZW50LCBwb2ludGVyXSk7XG4gIH07XG5cbiAgLy8gLS0tLS0gdXRpbHMgLS0tLS0gLy9cblxuICBVbmlkcmFnZ2VyLmdldFBvaW50ZXJQb2ludCA9IFVuaXBvaW50ZXIuZ2V0UG9pbnRlclBvaW50O1xuXG4gIC8vIC0tLS0tICAtLS0tLSAvL1xuXG4gIHJldHVybiBVbmlkcmFnZ2VyO1xufSk7XG5cbi8vIGRyYWdcbihmdW5jdGlvbiAod2luZG93LCBmYWN0b3J5KSB7XG4gIC8vIHVuaXZlcnNhbCBtb2R1bGUgZGVmaW5pdGlvblxuICBpZiAodHlwZW9mIGRlZmluZSA9PSAnZnVuY3Rpb24nICYmIGRlZmluZS5hbWQpIHtcbiAgICAvLyBBTURcbiAgICBkZWZpbmUoJ2ZsaWNraXR5L2pzL2RyYWcnLCBbJy4vZmxpY2tpdHknLCAndW5pZHJhZ2dlci91bmlkcmFnZ2VyJywgJ2Zpenp5LXVpLXV0aWxzL3V0aWxzJ10sIGZ1bmN0aW9uIChGbGlja2l0eSwgVW5pZHJhZ2dlciwgdXRpbHMpIHtcbiAgICAgIHJldHVybiBmYWN0b3J5KHdpbmRvdywgRmxpY2tpdHksIFVuaWRyYWdnZXIsIHV0aWxzKTtcbiAgICB9KTtcbiAgfSBlbHNlIGlmICgodHlwZW9mIG1vZHVsZSA9PT0gXCJ1bmRlZmluZWRcIiA/IFwidW5kZWZpbmVkXCIgOiBfdHlwZW9mKG1vZHVsZSkpID09ICdvYmplY3QnICYmIG1vZHVsZS5leHBvcnRzKSB7XG4gICAgLy8gQ29tbW9uSlNcbiAgICBtb2R1bGUuZXhwb3J0cyA9IGZhY3Rvcnkod2luZG93LCByZXF1aXJlKCcuL2ZsaWNraXR5JyksIHJlcXVpcmUoJ3VuaWRyYWdnZXInKSwgcmVxdWlyZSgnZml6enktdWktdXRpbHMnKSk7XG4gIH0gZWxzZSB7XG4gICAgLy8gYnJvd3NlciBnbG9iYWxcbiAgICB3aW5kb3cuRmxpY2tpdHkgPSBmYWN0b3J5KHdpbmRvdywgd2luZG93LkZsaWNraXR5LCB3aW5kb3cuVW5pZHJhZ2dlciwgd2luZG93LmZpenp5VUlVdGlscyk7XG4gIH1cbn0pKHdpbmRvdywgZnVuY3Rpb24gZmFjdG9yeSh3aW5kb3csIEZsaWNraXR5LCBVbmlkcmFnZ2VyLCB1dGlscykge1xuICAvLyAtLS0tLSBkZWZhdWx0cyAtLS0tLSAvL1xuXG4gIHV0aWxzLmV4dGVuZChGbGlja2l0eS5kZWZhdWx0cywge1xuICAgIGRyYWdnYWJsZTogJz4xJyxcbiAgICBkcmFnVGhyZXNob2xkOiAzXG4gIH0pO1xuXG4gIC8vIC0tLS0tIGNyZWF0ZSAtLS0tLSAvL1xuXG4gIEZsaWNraXR5LmNyZWF0ZU1ldGhvZHMucHVzaCgnX2NyZWF0ZURyYWcnKTtcblxuICAvLyAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLSBkcmFnIHByb3RvdHlwZSAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLSAvL1xuXG4gIHZhciBwcm90byA9IEZsaWNraXR5LnByb3RvdHlwZTtcbiAgdXRpbHMuZXh0ZW5kKHByb3RvLCBVbmlkcmFnZ2VyLnByb3RvdHlwZSk7XG4gIHByb3RvLl90b3VjaEFjdGlvblZhbHVlID0gJ3Bhbi15JztcblxuICAvLyAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLSAgLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0gLy9cblxuICBwcm90by5fY3JlYXRlRHJhZyA9IGZ1bmN0aW9uICgpIHtcbiAgICB0aGlzLm9uKCdhY3RpdmF0ZScsIHRoaXMub25BY3RpdmF0ZURyYWcpO1xuICAgIHRoaXMub24oJ3VpQ2hhbmdlJywgdGhpcy5fdWlDaGFuZ2VEcmFnKTtcbiAgICB0aGlzLm9uKCdkZWFjdGl2YXRlJywgdGhpcy5vbkRlYWN0aXZhdGVEcmFnKTtcbiAgICB0aGlzLm9uKCdjZWxsQ2hhbmdlJywgdGhpcy51cGRhdGVEcmFnZ2FibGUpO1xuICAgIC8vIFRPRE8gdXBkYXRlRHJhZ2dhYmxlIG9uIHJlc2l6ZT8gaWYgZ3JvdXBDZWxscyAmIHNsaWRlcyBjaGFuZ2VcbiAgfTtcblxuICBwcm90by5vbkFjdGl2YXRlRHJhZyA9IGZ1bmN0aW9uICgpIHtcbiAgICB0aGlzLmhhbmRsZXMgPSBbdGhpcy52aWV3cG9ydF07XG4gICAgdGhpcy5iaW5kSGFuZGxlcygpO1xuICAgIHRoaXMudXBkYXRlRHJhZ2dhYmxlKCk7XG4gIH07XG4gIHByb3RvLm9uRGVhY3RpdmF0ZURyYWcgPSBmdW5jdGlvbiAoKSB7XG4gICAgdGhpcy51bmJpbmRIYW5kbGVzKCk7XG4gICAgdGhpcy5lbGVtZW50LmNsYXNzTGlzdC5yZW1vdmUoJ2lzLWRyYWdnYWJsZScpO1xuICB9O1xuICBwcm90by51cGRhdGVEcmFnZ2FibGUgPSBmdW5jdGlvbiAoKSB7XG4gICAgLy8gZGlzYWJsZSBkcmFnZ2luZyBpZiBsZXNzIHRoYW4gMiBzbGlkZXMuICMyNzhcbiAgICBpZiAodGhpcy5vcHRpb25zLmRyYWdnYWJsZSA9PSAnPjEnKSB7XG4gICAgICB0aGlzLmlzRHJhZ2dhYmxlID0gdGhpcy5zbGlkZXMubGVuZ3RoID4gMTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5pc0RyYWdnYWJsZSA9IHRoaXMub3B0aW9ucy5kcmFnZ2FibGU7XG4gICAgfVxuICAgIGlmICh0aGlzLmlzRHJhZ2dhYmxlKSB7XG4gICAgICB0aGlzLmVsZW1lbnQuY2xhc3NMaXN0LmFkZCgnaXMtZHJhZ2dhYmxlJyk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuZWxlbWVudC5jbGFzc0xpc3QucmVtb3ZlKCdpcy1kcmFnZ2FibGUnKTtcbiAgICB9XG4gIH07XG5cbiAgLy8gYmFja3dhcmRzIGNvbXBhdGliaWxpdHlcbiAgcHJvdG8uYmluZERyYWcgPSBmdW5jdGlvbiAoKSB7XG4gICAgdGhpcy5vcHRpb25zLmRyYWdnYWJsZSA9IHRydWU7XG4gICAgdGhpcy51cGRhdGVEcmFnZ2FibGUoKTtcbiAgfTtcbiAgcHJvdG8udW5iaW5kRHJhZyA9IGZ1bmN0aW9uICgpIHtcbiAgICB0aGlzLm9wdGlvbnMuZHJhZ2dhYmxlID0gZmFsc2U7XG4gICAgdGhpcy51cGRhdGVEcmFnZ2FibGUoKTtcbiAgfTtcbiAgcHJvdG8uX3VpQ2hhbmdlRHJhZyA9IGZ1bmN0aW9uICgpIHtcbiAgICBkZWxldGUgdGhpcy5pc0ZyZWVTY3JvbGxpbmc7XG4gIH07XG5cbiAgLy8gLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0gcG9pbnRlciBldmVudHMgLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0gLy9cblxuICBwcm90by5wb2ludGVyRG93biA9IGZ1bmN0aW9uIChldmVudCwgcG9pbnRlcikge1xuICAgIGlmICghdGhpcy5pc0RyYWdnYWJsZSkge1xuICAgICAgdGhpcy5fcG9pbnRlckRvd25EZWZhdWx0KGV2ZW50LCBwb2ludGVyKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgdmFyIGlzT2theSA9IHRoaXMub2theVBvaW50ZXJEb3duKGV2ZW50KTtcbiAgICBpZiAoIWlzT2theSkge1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB0aGlzLl9wb2ludGVyRG93blByZXZlbnREZWZhdWx0KGV2ZW50KTtcbiAgICB0aGlzLnBvaW50ZXJEb3duRm9jdXMoZXZlbnQpO1xuICAgIC8vIGJsdXJcbiAgICBpZiAoZG9jdW1lbnQuYWN0aXZlRWxlbWVudCAhPSB0aGlzLmVsZW1lbnQpIHtcbiAgICAgIC8vIGRvIG5vdCBibHVyIGlmIGFscmVhZHkgZm9jdXNlZFxuICAgICAgdGhpcy5wb2ludGVyRG93bkJsdXIoKTtcbiAgICB9XG5cbiAgICAvLyBzdG9wIGlmIGl0IHdhcyBtb3ZpbmdcbiAgICB0aGlzLmRyYWdYID0gdGhpcy54O1xuICAgIHRoaXMudmlld3BvcnQuY2xhc3NMaXN0LmFkZCgnaXMtcG9pbnRlci1kb3duJyk7XG4gICAgLy8gdHJhY2sgc2Nyb2xsaW5nXG4gICAgdGhpcy5wb2ludGVyRG93blNjcm9sbCA9IGdldFNjcm9sbFBvc2l0aW9uKCk7XG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3Njcm9sbCcsIHRoaXMpO1xuICAgIHRoaXMuX3BvaW50ZXJEb3duRGVmYXVsdChldmVudCwgcG9pbnRlcik7XG4gIH07XG5cbiAgLy8gZGVmYXVsdCBwb2ludGVyRG93biBsb2dpYywgdXNlZCBmb3Igc3RhdGljQ2xpY2tcbiAgcHJvdG8uX3BvaW50ZXJEb3duRGVmYXVsdCA9IGZ1bmN0aW9uIChldmVudCwgcG9pbnRlcikge1xuICAgIC8vIHRyYWNrIHN0YXJ0IGV2ZW50IHBvc2l0aW9uXG4gICAgLy8gU2FmYXJpIDkgb3ZlcnJpZGVzIHBhZ2VYIGFuZCBwYWdlWS4gVGhlc2UgdmFsdWVzIG5lZWRzIHRvIGJlIGNvcGllZC4gIzc3OVxuICAgIHRoaXMucG9pbnRlckRvd25Qb2ludGVyID0ge1xuICAgICAgcGFnZVg6IHBvaW50ZXIucGFnZVgsXG4gICAgICBwYWdlWTogcG9pbnRlci5wYWdlWVxuICAgIH07XG4gICAgLy8gYmluZCBtb3ZlIGFuZCBlbmQgZXZlbnRzXG4gICAgdGhpcy5fYmluZFBvc3RTdGFydEV2ZW50cyhldmVudCk7XG4gICAgdGhpcy5kaXNwYXRjaEV2ZW50KCdwb2ludGVyRG93bicsIGV2ZW50LCBbcG9pbnRlcl0pO1xuICB9O1xuICB2YXIgZm9jdXNOb2RlcyA9IHtcbiAgICBJTlBVVDogdHJ1ZSxcbiAgICBURVhUQVJFQTogdHJ1ZSxcbiAgICBTRUxFQ1Q6IHRydWVcbiAgfTtcbiAgcHJvdG8ucG9pbnRlckRvd25Gb2N1cyA9IGZ1bmN0aW9uIChldmVudCkge1xuICAgIHZhciBpc0ZvY3VzTm9kZSA9IGZvY3VzTm9kZXNbZXZlbnQudGFyZ2V0Lm5vZGVOYW1lXTtcbiAgICBpZiAoIWlzRm9jdXNOb2RlKSB7XG4gICAgICB0aGlzLmZvY3VzKCk7XG4gICAgfVxuICB9O1xuICBwcm90by5fcG9pbnRlckRvd25QcmV2ZW50RGVmYXVsdCA9IGZ1bmN0aW9uIChldmVudCkge1xuICAgIHZhciBpc1RvdWNoU3RhcnQgPSBldmVudC50eXBlID09ICd0b3VjaHN0YXJ0JztcbiAgICB2YXIgaXNUb3VjaFBvaW50ZXIgPSBldmVudC5wb2ludGVyVHlwZSA9PSAndG91Y2gnO1xuICAgIHZhciBpc0ZvY3VzTm9kZSA9IGZvY3VzTm9kZXNbZXZlbnQudGFyZ2V0Lm5vZGVOYW1lXTtcbiAgICBpZiAoIWlzVG91Y2hTdGFydCAmJiAhaXNUb3VjaFBvaW50ZXIgJiYgIWlzRm9jdXNOb2RlKSB7XG4gICAgICBldmVudC5wcmV2ZW50RGVmYXVsdCgpO1xuICAgIH1cbiAgfTtcblxuICAvLyAtLS0tLSBtb3ZlIC0tLS0tIC8vXG5cbiAgcHJvdG8uaGFzRHJhZ1N0YXJ0ZWQgPSBmdW5jdGlvbiAobW92ZVZlY3Rvcikge1xuICAgIHJldHVybiBNYXRoLmFicyhtb3ZlVmVjdG9yLngpID4gdGhpcy5vcHRpb25zLmRyYWdUaHJlc2hvbGQ7XG4gIH07XG5cbiAgLy8gLS0tLS0gdXAgLS0tLS0gLy9cblxuICBwcm90by5wb2ludGVyVXAgPSBmdW5jdGlvbiAoZXZlbnQsIHBvaW50ZXIpIHtcbiAgICBkZWxldGUgdGhpcy5pc1RvdWNoU2Nyb2xsaW5nO1xuICAgIHRoaXMudmlld3BvcnQuY2xhc3NMaXN0LnJlbW92ZSgnaXMtcG9pbnRlci1kb3duJyk7XG4gICAgdGhpcy5kaXNwYXRjaEV2ZW50KCdwb2ludGVyVXAnLCBldmVudCwgW3BvaW50ZXJdKTtcbiAgICB0aGlzLl9kcmFnUG9pbnRlclVwKGV2ZW50LCBwb2ludGVyKTtcbiAgfTtcbiAgcHJvdG8ucG9pbnRlckRvbmUgPSBmdW5jdGlvbiAoKSB7XG4gICAgd2luZG93LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ3Njcm9sbCcsIHRoaXMpO1xuICAgIGRlbGV0ZSB0aGlzLnBvaW50ZXJEb3duU2Nyb2xsO1xuICB9O1xuXG4gIC8vIC0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tIGRyYWdnaW5nIC0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tIC8vXG5cbiAgcHJvdG8uZHJhZ1N0YXJ0ID0gZnVuY3Rpb24gKGV2ZW50LCBwb2ludGVyKSB7XG4gICAgaWYgKCF0aGlzLmlzRHJhZ2dhYmxlKSB7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHRoaXMuZHJhZ1N0YXJ0UG9zaXRpb24gPSB0aGlzLng7XG4gICAgdGhpcy5zdGFydEFuaW1hdGlvbigpO1xuICAgIHdpbmRvdy5yZW1vdmVFdmVudExpc3RlbmVyKCdzY3JvbGwnLCB0aGlzKTtcbiAgICB0aGlzLmRpc3BhdGNoRXZlbnQoJ2RyYWdTdGFydCcsIGV2ZW50LCBbcG9pbnRlcl0pO1xuICB9O1xuICBwcm90by5wb2ludGVyTW92ZSA9IGZ1bmN0aW9uIChldmVudCwgcG9pbnRlcikge1xuICAgIHZhciBtb3ZlVmVjdG9yID0gdGhpcy5fZHJhZ1BvaW50ZXJNb3ZlKGV2ZW50LCBwb2ludGVyKTtcbiAgICB0aGlzLmRpc3BhdGNoRXZlbnQoJ3BvaW50ZXJNb3ZlJywgZXZlbnQsIFtwb2ludGVyLCBtb3ZlVmVjdG9yXSk7XG4gICAgdGhpcy5fZHJhZ01vdmUoZXZlbnQsIHBvaW50ZXIsIG1vdmVWZWN0b3IpO1xuICB9O1xuICBwcm90by5kcmFnTW92ZSA9IGZ1bmN0aW9uIChldmVudCwgcG9pbnRlciwgbW92ZVZlY3Rvcikge1xuICAgIGlmICghdGhpcy5pc0RyYWdnYWJsZSkge1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBldmVudC5wcmV2ZW50RGVmYXVsdCgpO1xuICAgIHRoaXMucHJldmlvdXNEcmFnWCA9IHRoaXMuZHJhZ1g7XG4gICAgLy8gcmV2ZXJzZSBpZiByaWdodC10by1sZWZ0XG4gICAgdmFyIGRpcmVjdGlvbiA9IHRoaXMub3B0aW9ucy5yaWdodFRvTGVmdCA/IC0xIDogMTtcbiAgICBpZiAodGhpcy5vcHRpb25zLndyYXBBcm91bmQpIHtcbiAgICAgIC8vIHdyYXAgYXJvdW5kIG1vdmUuICM1ODlcbiAgICAgIG1vdmVWZWN0b3IueCAlPSB0aGlzLnNsaWRlYWJsZVdpZHRoO1xuICAgIH1cbiAgICB2YXIgZHJhZ1ggPSB0aGlzLmRyYWdTdGFydFBvc2l0aW9uICsgbW92ZVZlY3Rvci54ICogZGlyZWN0aW9uO1xuICAgIGlmICghdGhpcy5vcHRpb25zLndyYXBBcm91bmQgJiYgdGhpcy5zbGlkZXMubGVuZ3RoKSB7XG4gICAgICAvLyBzbG93IGRyYWdcbiAgICAgIHZhciBvcmlnaW5Cb3VuZCA9IE1hdGgubWF4KC10aGlzLnNsaWRlc1swXS50YXJnZXQsIHRoaXMuZHJhZ1N0YXJ0UG9zaXRpb24pO1xuICAgICAgZHJhZ1ggPSBkcmFnWCA+IG9yaWdpbkJvdW5kID8gKGRyYWdYICsgb3JpZ2luQm91bmQpICogMC41IDogZHJhZ1g7XG4gICAgICB2YXIgZW5kQm91bmQgPSBNYXRoLm1pbigtdGhpcy5nZXRMYXN0U2xpZGUoKS50YXJnZXQsIHRoaXMuZHJhZ1N0YXJ0UG9zaXRpb24pO1xuICAgICAgZHJhZ1ggPSBkcmFnWCA8IGVuZEJvdW5kID8gKGRyYWdYICsgZW5kQm91bmQpICogMC41IDogZHJhZ1g7XG4gICAgfVxuICAgIHRoaXMuZHJhZ1ggPSBkcmFnWDtcbiAgICB0aGlzLmRyYWdNb3ZlVGltZSA9IG5ldyBEYXRlKCk7XG4gICAgdGhpcy5kaXNwYXRjaEV2ZW50KCdkcmFnTW92ZScsIGV2ZW50LCBbcG9pbnRlciwgbW92ZVZlY3Rvcl0pO1xuICB9O1xuICBwcm90by5kcmFnRW5kID0gZnVuY3Rpb24gKGV2ZW50LCBwb2ludGVyKSB7XG4gICAgaWYgKCF0aGlzLmlzRHJhZ2dhYmxlKSB7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGlmICh0aGlzLm9wdGlvbnMuZnJlZVNjcm9sbCkge1xuICAgICAgdGhpcy5pc0ZyZWVTY3JvbGxpbmcgPSB0cnVlO1xuICAgIH1cbiAgICAvLyBzZXQgc2VsZWN0ZWRJbmRleCBiYXNlZCBvbiB3aGVyZSBmbGljayB3aWxsIGVuZCB1cFxuICAgIHZhciBpbmRleCA9IHRoaXMuZHJhZ0VuZFJlc3RpbmdTZWxlY3QoKTtcbiAgICBpZiAodGhpcy5vcHRpb25zLmZyZWVTY3JvbGwgJiYgIXRoaXMub3B0aW9ucy53cmFwQXJvdW5kKSB7XG4gICAgICAvLyBpZiBmcmVlLXNjcm9sbCAmIG5vdCB3cmFwIGFyb3VuZFxuICAgICAgLy8gZG8gbm90IGZyZWUtc2Nyb2xsIGlmIGdvaW5nIG91dHNpZGUgb2YgYm91bmRpbmcgc2xpZGVzXG4gICAgICAvLyBzbyBib3VuZGluZyBzbGlkZXMgY2FuIGF0dHJhY3Qgc2xpZGVyLCBhbmQga2VlcCBpdCBpbiBib3VuZHNcbiAgICAgIHZhciByZXN0aW5nWCA9IHRoaXMuZ2V0UmVzdGluZ1Bvc2l0aW9uKCk7XG4gICAgICB0aGlzLmlzRnJlZVNjcm9sbGluZyA9IC1yZXN0aW5nWCA+IHRoaXMuc2xpZGVzWzBdLnRhcmdldCAmJiAtcmVzdGluZ1ggPCB0aGlzLmdldExhc3RTbGlkZSgpLnRhcmdldDtcbiAgICB9IGVsc2UgaWYgKCF0aGlzLm9wdGlvbnMuZnJlZVNjcm9sbCAmJiBpbmRleCA9PSB0aGlzLnNlbGVjdGVkSW5kZXgpIHtcbiAgICAgIC8vIGJvb3N0IHNlbGVjdGlvbiBpZiBzZWxlY3RlZCBpbmRleCBoYXMgbm90IGNoYW5nZWRcbiAgICAgIGluZGV4ICs9IHRoaXMuZHJhZ0VuZEJvb3N0U2VsZWN0KCk7XG4gICAgfVxuICAgIGRlbGV0ZSB0aGlzLnByZXZpb3VzRHJhZ1g7XG4gICAgLy8gYXBwbHkgc2VsZWN0aW9uXG4gICAgLy8gVE9ETyByZWZhY3RvciB0aGlzLCBzZWxlY3RpbmcgaGVyZSBmZWVscyB3ZWlyZFxuICAgIC8vIEhBQ0ssIHNldCBmbGFnIHNvIGRyYWdnaW5nIHN0YXlzIGluIGNvcnJlY3QgZGlyZWN0aW9uXG4gICAgdGhpcy5pc0RyYWdTZWxlY3QgPSB0aGlzLm9wdGlvbnMud3JhcEFyb3VuZDtcbiAgICB0aGlzLnNlbGVjdChpbmRleCk7XG4gICAgZGVsZXRlIHRoaXMuaXNEcmFnU2VsZWN0O1xuICAgIHRoaXMuZGlzcGF0Y2hFdmVudCgnZHJhZ0VuZCcsIGV2ZW50LCBbcG9pbnRlcl0pO1xuICB9O1xuICBwcm90by5kcmFnRW5kUmVzdGluZ1NlbGVjdCA9IGZ1bmN0aW9uICgpIHtcbiAgICB2YXIgcmVzdGluZ1ggPSB0aGlzLmdldFJlc3RpbmdQb3NpdGlvbigpO1xuICAgIC8vIGhvdyBmYXIgYXdheSBmcm9tIHNlbGVjdGVkIHNsaWRlXG4gICAgdmFyIGRpc3RhbmNlID0gTWF0aC5hYnModGhpcy5nZXRTbGlkZURpc3RhbmNlKC1yZXN0aW5nWCwgdGhpcy5zZWxlY3RlZEluZGV4KSk7XG4gICAgLy8gZ2V0IGNsb3NldCByZXN0aW5nIGdvaW5nIHVwIGFuZCBnb2luZyBkb3duXG4gICAgdmFyIHBvc2l0aXZlUmVzdGluZyA9IHRoaXMuX2dldENsb3Nlc3RSZXN0aW5nKHJlc3RpbmdYLCBkaXN0YW5jZSwgMSk7XG4gICAgdmFyIG5lZ2F0aXZlUmVzdGluZyA9IHRoaXMuX2dldENsb3Nlc3RSZXN0aW5nKHJlc3RpbmdYLCBkaXN0YW5jZSwgLTEpO1xuICAgIC8vIHVzZSBjbG9zZXIgcmVzdGluZyBmb3Igd3JhcC1hcm91bmRcbiAgICB2YXIgaW5kZXggPSBwb3NpdGl2ZVJlc3RpbmcuZGlzdGFuY2UgPCBuZWdhdGl2ZVJlc3RpbmcuZGlzdGFuY2UgPyBwb3NpdGl2ZVJlc3RpbmcuaW5kZXggOiBuZWdhdGl2ZVJlc3RpbmcuaW5kZXg7XG4gICAgcmV0dXJuIGluZGV4O1xuICB9O1xuXG4gIC8qKlxuICAgKiBnaXZlbiByZXN0aW5nIFggYW5kIGRpc3RhbmNlIHRvIHNlbGVjdGVkIGNlbGxcbiAgICogZ2V0IHRoZSBkaXN0YW5jZSBhbmQgaW5kZXggb2YgdGhlIGNsb3Nlc3QgY2VsbFxuICAgKiBAcGFyYW0ge051bWJlcn0gcmVzdGluZ1ggLSBlc3RpbWF0ZWQgcG9zdC1mbGljayByZXN0aW5nIHBvc2l0aW9uXG4gICAqIEBwYXJhbSB7TnVtYmVyfSBkaXN0YW5jZSAtIGRpc3RhbmNlIHRvIHNlbGVjdGVkIGNlbGxcbiAgICogQHBhcmFtIHtJbnRlZ2VyfSBpbmNyZW1lbnQgLSArMSBvciAtMSwgZ29pbmcgdXAgb3IgZG93blxuICAgKiBAcmV0dXJucyB7T2JqZWN0fSAtIHsgZGlzdGFuY2U6IHtOdW1iZXJ9LCBpbmRleDoge0ludGVnZXJ9IH1cbiAgICovXG4gIHByb3RvLl9nZXRDbG9zZXN0UmVzdGluZyA9IGZ1bmN0aW9uIChyZXN0aW5nWCwgZGlzdGFuY2UsIGluY3JlbWVudCkge1xuICAgIHZhciBpbmRleCA9IHRoaXMuc2VsZWN0ZWRJbmRleDtcbiAgICB2YXIgbWluRGlzdGFuY2UgPSBJbmZpbml0eTtcbiAgICB2YXIgY29uZGl0aW9uID0gdGhpcy5vcHRpb25zLmNvbnRhaW4gJiYgIXRoaXMub3B0aW9ucy53cmFwQXJvdW5kID9cbiAgICAvLyBpZiBjb250YWluLCBrZWVwIGdvaW5nIGlmIGRpc3RhbmNlIGlzIGVxdWFsIHRvIG1pbkRpc3RhbmNlXG4gICAgZnVuY3Rpb24gKGRpc3QsIG1pbkRpc3QpIHtcbiAgICAgIHJldHVybiBkaXN0IDw9IG1pbkRpc3Q7XG4gICAgfSA6IGZ1bmN0aW9uIChkaXN0LCBtaW5EaXN0KSB7XG4gICAgICByZXR1cm4gZGlzdCA8IG1pbkRpc3Q7XG4gICAgfTtcbiAgICB3aGlsZSAoY29uZGl0aW9uKGRpc3RhbmNlLCBtaW5EaXN0YW5jZSkpIHtcbiAgICAgIC8vIG1lYXN1cmUgZGlzdGFuY2UgdG8gbmV4dCBjZWxsXG4gICAgICBpbmRleCArPSBpbmNyZW1lbnQ7XG4gICAgICBtaW5EaXN0YW5jZSA9IGRpc3RhbmNlO1xuICAgICAgZGlzdGFuY2UgPSB0aGlzLmdldFNsaWRlRGlzdGFuY2UoLXJlc3RpbmdYLCBpbmRleCk7XG4gICAgICBpZiAoZGlzdGFuY2UgPT09IG51bGwpIHtcbiAgICAgICAgYnJlYWs7XG4gICAgICB9XG4gICAgICBkaXN0YW5jZSA9IE1hdGguYWJzKGRpc3RhbmNlKTtcbiAgICB9XG4gICAgcmV0dXJuIHtcbiAgICAgIGRpc3RhbmNlOiBtaW5EaXN0YW5jZSxcbiAgICAgIC8vIHNlbGVjdGVkIHdhcyBwcmV2aW91cyBpbmRleFxuICAgICAgaW5kZXg6IGluZGV4IC0gaW5jcmVtZW50XG4gICAgfTtcbiAgfTtcblxuICAvKipcbiAgICogbWVhc3VyZSBkaXN0YW5jZSBiZXR3ZWVuIHggYW5kIGEgc2xpZGUgdGFyZ2V0XG4gICAqIEBwYXJhbSB7TnVtYmVyfSB4IC0gaG9yaXpvbnRhbCBwb3NpdGlvblxuICAgKiBAcGFyYW0ge0ludGVnZXJ9IGluZGV4IC0gc2xpZGUgaW5kZXhcbiAgICogQHJldHVybnMge051bWJlcn0gLSBzbGlkZSBkaXN0YW5jZVxuICAgKi9cbiAgcHJvdG8uZ2V0U2xpZGVEaXN0YW5jZSA9IGZ1bmN0aW9uICh4LCBpbmRleCkge1xuICAgIHZhciBsZW4gPSB0aGlzLnNsaWRlcy5sZW5ndGg7XG4gICAgLy8gd3JhcCBhcm91bmQgaWYgYXQgbGVhc3QgMiBzbGlkZXNcbiAgICB2YXIgaXNXcmFwQXJvdW5kID0gdGhpcy5vcHRpb25zLndyYXBBcm91bmQgJiYgbGVuID4gMTtcbiAgICB2YXIgc2xpZGVJbmRleCA9IGlzV3JhcEFyb3VuZCA/IHV0aWxzLm1vZHVsbyhpbmRleCwgbGVuKSA6IGluZGV4O1xuICAgIHZhciBzbGlkZSA9IHRoaXMuc2xpZGVzW3NsaWRlSW5kZXhdO1xuICAgIGlmICghc2xpZGUpIHtcbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgICAvLyBhZGQgZGlzdGFuY2UgZm9yIHdyYXAtYXJvdW5kIHNsaWRlc1xuICAgIHZhciB3cmFwID0gaXNXcmFwQXJvdW5kID8gdGhpcy5zbGlkZWFibGVXaWR0aCAqIE1hdGguZmxvb3IoaW5kZXggLyBsZW4pIDogMDtcbiAgICByZXR1cm4geCAtIChzbGlkZS50YXJnZXQgKyB3cmFwKTtcbiAgfTtcbiAgcHJvdG8uZHJhZ0VuZEJvb3N0U2VsZWN0ID0gZnVuY3Rpb24gKCkge1xuICAgIC8vIGRvIG5vdCBib29zdCBpZiBubyBwcmV2aW91c0RyYWdYIG9yIGRyYWdNb3ZlVGltZVxuICAgIGlmICh0aGlzLnByZXZpb3VzRHJhZ1ggPT09IHVuZGVmaW5lZCB8fCAhdGhpcy5kcmFnTW92ZVRpbWUgfHxcbiAgICAvLyBvciBpZiBkcmFnIHdhcyBoZWxkIGZvciAxMDAgbXNcbiAgICBuZXcgRGF0ZSgpIC0gdGhpcy5kcmFnTW92ZVRpbWUgPiAxMDApIHtcbiAgICAgIHJldHVybiAwO1xuICAgIH1cbiAgICB2YXIgZGlzdGFuY2UgPSB0aGlzLmdldFNsaWRlRGlzdGFuY2UoLXRoaXMuZHJhZ1gsIHRoaXMuc2VsZWN0ZWRJbmRleCk7XG4gICAgdmFyIGRlbHRhID0gdGhpcy5wcmV2aW91c0RyYWdYIC0gdGhpcy5kcmFnWDtcbiAgICBpZiAoZGlzdGFuY2UgPiAwICYmIGRlbHRhID4gMCkge1xuICAgICAgLy8gYm9vc3QgdG8gbmV4dCBpZiBtb3ZpbmcgdG93YXJkcyB0aGUgcmlnaHQsIGFuZCBwb3NpdGl2ZSB2ZWxvY2l0eVxuICAgICAgcmV0dXJuIDE7XG4gICAgfSBlbHNlIGlmIChkaXN0YW5jZSA8IDAgJiYgZGVsdGEgPCAwKSB7XG4gICAgICAvLyBib29zdCB0byBwcmV2aW91cyBpZiBtb3ZpbmcgdG93YXJkcyB0aGUgbGVmdCwgYW5kIG5lZ2F0aXZlIHZlbG9jaXR5XG4gICAgICByZXR1cm4gLTE7XG4gICAgfVxuICAgIHJldHVybiAwO1xuICB9O1xuXG4gIC8vIC0tLS0tIHN0YXRpY0NsaWNrIC0tLS0tIC8vXG5cbiAgcHJvdG8uc3RhdGljQ2xpY2sgPSBmdW5jdGlvbiAoZXZlbnQsIHBvaW50ZXIpIHtcbiAgICAvLyBnZXQgY2xpY2tlZENlbGwsIGlmIGNlbGwgd2FzIGNsaWNrZWRcbiAgICB2YXIgY2xpY2tlZENlbGwgPSB0aGlzLmdldFBhcmVudENlbGwoZXZlbnQudGFyZ2V0KTtcbiAgICB2YXIgY2VsbEVsZW0gPSBjbGlja2VkQ2VsbCAmJiBjbGlja2VkQ2VsbC5lbGVtZW50O1xuICAgIHZhciBjZWxsSW5kZXggPSBjbGlja2VkQ2VsbCAmJiB0aGlzLmNlbGxzLmluZGV4T2YoY2xpY2tlZENlbGwpO1xuICAgIHRoaXMuZGlzcGF0Y2hFdmVudCgnc3RhdGljQ2xpY2snLCBldmVudCwgW3BvaW50ZXIsIGNlbGxFbGVtLCBjZWxsSW5kZXhdKTtcbiAgfTtcblxuICAvLyAtLS0tLSBzY3JvbGwgLS0tLS0gLy9cblxuICBwcm90by5vbnNjcm9sbCA9IGZ1bmN0aW9uICgpIHtcbiAgICB2YXIgc2Nyb2xsID0gZ2V0U2Nyb2xsUG9zaXRpb24oKTtcbiAgICB2YXIgc2Nyb2xsTW92ZVggPSB0aGlzLnBvaW50ZXJEb3duU2Nyb2xsLnggLSBzY3JvbGwueDtcbiAgICB2YXIgc2Nyb2xsTW92ZVkgPSB0aGlzLnBvaW50ZXJEb3duU2Nyb2xsLnkgLSBzY3JvbGwueTtcbiAgICAvLyBjYW5jZWwgY2xpY2svdGFwIGlmIHNjcm9sbCBpcyB0b28gbXVjaFxuICAgIGlmIChNYXRoLmFicyhzY3JvbGxNb3ZlWCkgPiAzIHx8IE1hdGguYWJzKHNjcm9sbE1vdmVZKSA+IDMpIHtcbiAgICAgIHRoaXMuX3BvaW50ZXJEb25lKCk7XG4gICAgfVxuICB9O1xuXG4gIC8vIC0tLS0tIHV0aWxzIC0tLS0tIC8vXG5cbiAgZnVuY3Rpb24gZ2V0U2Nyb2xsUG9zaXRpb24oKSB7XG4gICAgcmV0dXJuIHtcbiAgICAgIHg6IHdpbmRvdy5wYWdlWE9mZnNldCxcbiAgICAgIHk6IHdpbmRvdy5wYWdlWU9mZnNldFxuICAgIH07XG4gIH1cblxuICAvLyAtLS0tLSAgLS0tLS0gLy9cblxuICByZXR1cm4gRmxpY2tpdHk7XG59KTtcblxuLy8gcHJldi9uZXh0IGJ1dHRvbnNcbihmdW5jdGlvbiAod2luZG93LCBmYWN0b3J5KSB7XG4gIC8vIHVuaXZlcnNhbCBtb2R1bGUgZGVmaW5pdGlvblxuICBpZiAodHlwZW9mIGRlZmluZSA9PSAnZnVuY3Rpb24nICYmIGRlZmluZS5hbWQpIHtcbiAgICAvLyBBTURcbiAgICBkZWZpbmUoJ2ZsaWNraXR5L2pzL3ByZXYtbmV4dC1idXR0b24nLCBbJy4vZmxpY2tpdHknLCAndW5pcG9pbnRlci91bmlwb2ludGVyJywgJ2Zpenp5LXVpLXV0aWxzL3V0aWxzJ10sIGZ1bmN0aW9uIChGbGlja2l0eSwgVW5pcG9pbnRlciwgdXRpbHMpIHtcbiAgICAgIHJldHVybiBmYWN0b3J5KHdpbmRvdywgRmxpY2tpdHksIFVuaXBvaW50ZXIsIHV0aWxzKTtcbiAgICB9KTtcbiAgfSBlbHNlIGlmICgodHlwZW9mIG1vZHVsZSA9PT0gXCJ1bmRlZmluZWRcIiA/IFwidW5kZWZpbmVkXCIgOiBfdHlwZW9mKG1vZHVsZSkpID09ICdvYmplY3QnICYmIG1vZHVsZS5leHBvcnRzKSB7XG4gICAgLy8gQ29tbW9uSlNcbiAgICBtb2R1bGUuZXhwb3J0cyA9IGZhY3Rvcnkod2luZG93LCByZXF1aXJlKCcuL2ZsaWNraXR5JyksIHJlcXVpcmUoJ3VuaXBvaW50ZXInKSwgcmVxdWlyZSgnZml6enktdWktdXRpbHMnKSk7XG4gIH0gZWxzZSB7XG4gICAgLy8gYnJvd3NlciBnbG9iYWxcbiAgICBmYWN0b3J5KHdpbmRvdywgd2luZG93LkZsaWNraXR5LCB3aW5kb3cuVW5pcG9pbnRlciwgd2luZG93LmZpenp5VUlVdGlscyk7XG4gIH1cbn0pKHdpbmRvdywgZnVuY3Rpb24gZmFjdG9yeSh3aW5kb3csIEZsaWNraXR5LCBVbmlwb2ludGVyLCB1dGlscykge1xuICAndXNlIHN0cmljdCc7XG5cbiAgdmFyIHN2Z1VSSSA9ICdodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2Zyc7XG5cbiAgLy8gLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0gUHJldk5leHRCdXR0b24gLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0gLy9cblxuICBmdW5jdGlvbiBQcmV2TmV4dEJ1dHRvbihkaXJlY3Rpb24sIHBhcmVudCkge1xuICAgIHRoaXMuZGlyZWN0aW9uID0gZGlyZWN0aW9uO1xuICAgIHRoaXMucGFyZW50ID0gcGFyZW50O1xuICAgIHRoaXMuX2NyZWF0ZSgpO1xuICB9XG4gIFByZXZOZXh0QnV0dG9uLnByb3RvdHlwZSA9IE9iamVjdC5jcmVhdGUoVW5pcG9pbnRlci5wcm90b3R5cGUpO1xuICBQcmV2TmV4dEJ1dHRvbi5wcm90b3R5cGUuX2NyZWF0ZSA9IGZ1bmN0aW9uICgpIHtcbiAgICAvLyBwcm9wZXJ0aWVzXG4gICAgdGhpcy5pc0VuYWJsZWQgPSB0cnVlO1xuICAgIHRoaXMuaXNQcmV2aW91cyA9IHRoaXMuZGlyZWN0aW9uID09IC0xO1xuICAgIHZhciBsZWZ0RGlyZWN0aW9uID0gdGhpcy5wYXJlbnQub3B0aW9ucy5yaWdodFRvTGVmdCA/IDEgOiAtMTtcbiAgICB0aGlzLmlzTGVmdCA9IHRoaXMuZGlyZWN0aW9uID09IGxlZnREaXJlY3Rpb247XG4gICAgdmFyIGVsZW1lbnQgPSB0aGlzLmVsZW1lbnQgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTtcbiAgICBlbGVtZW50LmNsYXNzTmFtZSA9ICdmbGlja2l0eS1idXR0b24gZmxpY2tpdHktcHJldi1uZXh0LWJ1dHRvbic7XG4gICAgZWxlbWVudC5jbGFzc05hbWUgKz0gdGhpcy5pc1ByZXZpb3VzID8gJyBwcmV2aW91cycgOiAnIG5leHQnO1xuICAgIC8vIHByZXZlbnQgYnV0dG9uIGZyb20gc3VibWl0dGluZyBmb3JtIGh0dHA6Ly9zdGFja292ZXJmbG93LmNvbS9hLzEwODM2MDc2LzE4MjE4M1xuICAgIGVsZW1lbnQuc2V0QXR0cmlidXRlKCd0eXBlJywgJ2J1dHRvbicpO1xuICAgIC8vIGluaXQgYXMgZGlzYWJsZWRcbiAgICB0aGlzLmRpc2FibGUoKTtcbiAgICBlbGVtZW50LnNldEF0dHJpYnV0ZSgnYXJpYS1sYWJlbCcsIHRoaXMuaXNQcmV2aW91cyA/ICdQcmV2aW91cycgOiAnTmV4dCcpO1xuXG4gICAgLy8gY3JlYXRlIGFycm93XG4gICAgdmFyIHN2ZyA9IHRoaXMuY3JlYXRlU1ZHKCk7XG4gICAgZWxlbWVudC5hcHBlbmRDaGlsZChzdmcpO1xuICAgIC8vIGV2ZW50c1xuICAgIHRoaXMucGFyZW50Lm9uKCdzZWxlY3QnLCB0aGlzLnVwZGF0ZS5iaW5kKHRoaXMpKTtcbiAgICB0aGlzLm9uKCdwb2ludGVyRG93bicsIHRoaXMucGFyZW50LmNoaWxkVUlQb2ludGVyRG93bi5iaW5kKHRoaXMucGFyZW50KSk7XG4gIH07XG4gIFByZXZOZXh0QnV0dG9uLnByb3RvdHlwZS5hY3RpdmF0ZSA9IGZ1bmN0aW9uICgpIHtcbiAgICB0aGlzLmJpbmRTdGFydEV2ZW50KHRoaXMuZWxlbWVudCk7XG4gICAgdGhpcy5lbGVtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgdGhpcyk7XG4gICAgLy8gYWRkIHRvIERPTVxuICAgIHRoaXMucGFyZW50LmVsZW1lbnQuYXBwZW5kQ2hpbGQodGhpcy5lbGVtZW50KTtcbiAgfTtcbiAgUHJldk5leHRCdXR0b24ucHJvdG90eXBlLmRlYWN0aXZhdGUgPSBmdW5jdGlvbiAoKSB7XG4gICAgLy8gcmVtb3ZlIGZyb20gRE9NXG4gICAgdGhpcy5wYXJlbnQuZWxlbWVudC5yZW1vdmVDaGlsZCh0aGlzLmVsZW1lbnQpO1xuICAgIC8vIGNsaWNrIGV2ZW50c1xuICAgIHRoaXMudW5iaW5kU3RhcnRFdmVudCh0aGlzLmVsZW1lbnQpO1xuICAgIHRoaXMuZWxlbWVudC5yZW1vdmVFdmVudExpc3RlbmVyKCdjbGljaycsIHRoaXMpO1xuICB9O1xuICBQcmV2TmV4dEJ1dHRvbi5wcm90b3R5cGUuY3JlYXRlU1ZHID0gZnVuY3Rpb24gKCkge1xuICAgIHZhciBzdmcgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50TlMoc3ZnVVJJLCAnc3ZnJyk7XG4gICAgc3ZnLnNldEF0dHJpYnV0ZSgnY2xhc3MnLCAnZmxpY2tpdHktYnV0dG9uLWljb24nKTtcbiAgICBzdmcuc2V0QXR0cmlidXRlKCd2aWV3Qm94JywgJzAgMCAxMDAgMTAwJyk7XG4gICAgdmFyIHBhdGggPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50TlMoc3ZnVVJJLCAncGF0aCcpO1xuICAgIHZhciBwYXRoTW92ZW1lbnRzID0gZ2V0QXJyb3dNb3ZlbWVudHModGhpcy5wYXJlbnQub3B0aW9ucy5hcnJvd1NoYXBlKTtcbiAgICBwYXRoLnNldEF0dHJpYnV0ZSgnZCcsIHBhdGhNb3ZlbWVudHMpO1xuICAgIHBhdGguc2V0QXR0cmlidXRlKCdjbGFzcycsICdhcnJvdycpO1xuICAgIC8vIHJvdGF0ZSBhcnJvd1xuICAgIGlmICghdGhpcy5pc0xlZnQpIHtcbiAgICAgIHBhdGguc2V0QXR0cmlidXRlKCd0cmFuc2Zvcm0nLCAndHJhbnNsYXRlKDEwMCwgMTAwKSByb3RhdGUoMTgwKSAnKTtcbiAgICB9XG4gICAgc3ZnLmFwcGVuZENoaWxkKHBhdGgpO1xuICAgIHJldHVybiBzdmc7XG4gIH07XG5cbiAgLy8gZ2V0IFNWRyBwYXRoIG1vdm1lbWVudFxuICBmdW5jdGlvbiBnZXRBcnJvd01vdmVtZW50cyhzaGFwZSkge1xuICAgIC8vIHVzZSBzaGFwZSBhcyBtb3ZlbWVudCBpZiBzdHJpbmdcbiAgICBpZiAodHlwZW9mIHNoYXBlID09ICdzdHJpbmcnKSB7XG4gICAgICByZXR1cm4gc2hhcGU7XG4gICAgfVxuICAgIC8vIGNyZWF0ZSBtb3ZlbWVudCBzdHJpbmdcbiAgICByZXR1cm4gJ00gJyArIHNoYXBlLngwICsgJyw1MCcgKyAnIEwgJyArIHNoYXBlLngxICsgJywnICsgKHNoYXBlLnkxICsgNTApICsgJyBMICcgKyBzaGFwZS54MiArICcsJyArIChzaGFwZS55MiArIDUwKSArICcgTCAnICsgc2hhcGUueDMgKyAnLDUwICcgKyAnIEwgJyArIHNoYXBlLngyICsgJywnICsgKDUwIC0gc2hhcGUueTIpICsgJyBMICcgKyBzaGFwZS54MSArICcsJyArICg1MCAtIHNoYXBlLnkxKSArICcgWic7XG4gIH1cbiAgUHJldk5leHRCdXR0b24ucHJvdG90eXBlLmhhbmRsZUV2ZW50ID0gdXRpbHMuaGFuZGxlRXZlbnQ7XG4gIFByZXZOZXh0QnV0dG9uLnByb3RvdHlwZS5vbmNsaWNrID0gZnVuY3Rpb24gKCkge1xuICAgIGlmICghdGhpcy5pc0VuYWJsZWQpIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgdGhpcy5wYXJlbnQudWlDaGFuZ2UoKTtcbiAgICB2YXIgbWV0aG9kID0gdGhpcy5pc1ByZXZpb3VzID8gJ3ByZXZpb3VzJyA6ICduZXh0JztcbiAgICB0aGlzLnBhcmVudFttZXRob2RdKCk7XG4gIH07XG5cbiAgLy8gLS0tLS0gIC0tLS0tIC8vXG5cbiAgUHJldk5leHRCdXR0b24ucHJvdG90eXBlLmVuYWJsZSA9IGZ1bmN0aW9uICgpIHtcbiAgICBpZiAodGhpcy5pc0VuYWJsZWQpIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgdGhpcy5lbGVtZW50LmRpc2FibGVkID0gZmFsc2U7XG4gICAgdGhpcy5pc0VuYWJsZWQgPSB0cnVlO1xuICB9O1xuICBQcmV2TmV4dEJ1dHRvbi5wcm90b3R5cGUuZGlzYWJsZSA9IGZ1bmN0aW9uICgpIHtcbiAgICBpZiAoIXRoaXMuaXNFbmFibGVkKSB7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHRoaXMuZWxlbWVudC5kaXNhYmxlZCA9IHRydWU7XG4gICAgdGhpcy5pc0VuYWJsZWQgPSBmYWxzZTtcbiAgfTtcbiAgUHJldk5leHRCdXR0b24ucHJvdG90eXBlLnVwZGF0ZSA9IGZ1bmN0aW9uICgpIHtcbiAgICAvLyBpbmRleCBvZiBmaXJzdCBvciBsYXN0IHNsaWRlLCBpZiBwcmV2aW91cyBvciBuZXh0XG4gICAgdmFyIHNsaWRlcyA9IHRoaXMucGFyZW50LnNsaWRlcztcbiAgICAvLyBlbmFibGUgaXMgd3JhcEFyb3VuZCBhbmQgYXQgbGVhc3QgMiBzbGlkZXNcbiAgICBpZiAodGhpcy5wYXJlbnQub3B0aW9ucy53cmFwQXJvdW5kICYmIHNsaWRlcy5sZW5ndGggPiAxKSB7XG4gICAgICB0aGlzLmVuYWJsZSgpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB2YXIgbGFzdEluZGV4ID0gc2xpZGVzLmxlbmd0aCA/IHNsaWRlcy5sZW5ndGggLSAxIDogMDtcbiAgICB2YXIgYm91bmRJbmRleCA9IHRoaXMuaXNQcmV2aW91cyA/IDAgOiBsYXN0SW5kZXg7XG4gICAgdmFyIG1ldGhvZCA9IHRoaXMucGFyZW50LnNlbGVjdGVkSW5kZXggPT0gYm91bmRJbmRleCA/ICdkaXNhYmxlJyA6ICdlbmFibGUnO1xuICAgIHRoaXNbbWV0aG9kXSgpO1xuICB9O1xuICBQcmV2TmV4dEJ1dHRvbi5wcm90b3R5cGUuZGVzdHJveSA9IGZ1bmN0aW9uICgpIHtcbiAgICB0aGlzLmRlYWN0aXZhdGUoKTtcbiAgICB0aGlzLmFsbE9mZigpO1xuICB9O1xuXG4gIC8vIC0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tIEZsaWNraXR5IHByb3RvdHlwZSAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLSAvL1xuXG4gIHV0aWxzLmV4dGVuZChGbGlja2l0eS5kZWZhdWx0cywge1xuICAgIHByZXZOZXh0QnV0dG9uczogdHJ1ZSxcbiAgICBhcnJvd1NoYXBlOiB7XG4gICAgICB4MDogMTAsXG4gICAgICB4MTogNjAsXG4gICAgICB5MTogNTAsXG4gICAgICB4MjogNzAsXG4gICAgICB5MjogNDAsXG4gICAgICB4MzogMzBcbiAgICB9XG4gIH0pO1xuICBGbGlja2l0eS5jcmVhdGVNZXRob2RzLnB1c2goJ19jcmVhdGVQcmV2TmV4dEJ1dHRvbnMnKTtcbiAgdmFyIHByb3RvID0gRmxpY2tpdHkucHJvdG90eXBlO1xuICBwcm90by5fY3JlYXRlUHJldk5leHRCdXR0b25zID0gZnVuY3Rpb24gKCkge1xuICAgIGlmICghdGhpcy5vcHRpb25zLnByZXZOZXh0QnV0dG9ucykge1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB0aGlzLnByZXZCdXR0b24gPSBuZXcgUHJldk5leHRCdXR0b24oLTEsIHRoaXMpO1xuICAgIHRoaXMubmV4dEJ1dHRvbiA9IG5ldyBQcmV2TmV4dEJ1dHRvbigxLCB0aGlzKTtcbiAgICB0aGlzLm9uKCdhY3RpdmF0ZScsIHRoaXMuYWN0aXZhdGVQcmV2TmV4dEJ1dHRvbnMpO1xuICB9O1xuICBwcm90by5hY3RpdmF0ZVByZXZOZXh0QnV0dG9ucyA9IGZ1bmN0aW9uICgpIHtcbiAgICB0aGlzLnByZXZCdXR0b24uYWN0aXZhdGUoKTtcbiAgICB0aGlzLm5leHRCdXR0b24uYWN0aXZhdGUoKTtcbiAgICB0aGlzLm9uKCdkZWFjdGl2YXRlJywgdGhpcy5kZWFjdGl2YXRlUHJldk5leHRCdXR0b25zKTtcbiAgfTtcbiAgcHJvdG8uZGVhY3RpdmF0ZVByZXZOZXh0QnV0dG9ucyA9IGZ1bmN0aW9uICgpIHtcbiAgICB0aGlzLnByZXZCdXR0b24uZGVhY3RpdmF0ZSgpO1xuICAgIHRoaXMubmV4dEJ1dHRvbi5kZWFjdGl2YXRlKCk7XG4gICAgdGhpcy5vZmYoJ2RlYWN0aXZhdGUnLCB0aGlzLmRlYWN0aXZhdGVQcmV2TmV4dEJ1dHRvbnMpO1xuICB9O1xuXG4gIC8vIC0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tICAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLSAvL1xuXG4gIEZsaWNraXR5LlByZXZOZXh0QnV0dG9uID0gUHJldk5leHRCdXR0b247XG4gIHJldHVybiBGbGlja2l0eTtcbn0pO1xuXG4vLyBwYWdlIGRvdHNcbihmdW5jdGlvbiAod2luZG93LCBmYWN0b3J5KSB7XG4gIC8vIHVuaXZlcnNhbCBtb2R1bGUgZGVmaW5pdGlvblxuICBpZiAodHlwZW9mIGRlZmluZSA9PSAnZnVuY3Rpb24nICYmIGRlZmluZS5hbWQpIHtcbiAgICAvLyBBTURcbiAgICBkZWZpbmUoJ2ZsaWNraXR5L2pzL3BhZ2UtZG90cycsIFsnLi9mbGlja2l0eScsICd1bmlwb2ludGVyL3VuaXBvaW50ZXInLCAnZml6enktdWktdXRpbHMvdXRpbHMnXSwgZnVuY3Rpb24gKEZsaWNraXR5LCBVbmlwb2ludGVyLCB1dGlscykge1xuICAgICAgcmV0dXJuIGZhY3Rvcnkod2luZG93LCBGbGlja2l0eSwgVW5pcG9pbnRlciwgdXRpbHMpO1xuICAgIH0pO1xuICB9IGVsc2UgaWYgKCh0eXBlb2YgbW9kdWxlID09PSBcInVuZGVmaW5lZFwiID8gXCJ1bmRlZmluZWRcIiA6IF90eXBlb2YobW9kdWxlKSkgPT0gJ29iamVjdCcgJiYgbW9kdWxlLmV4cG9ydHMpIHtcbiAgICAvLyBDb21tb25KU1xuICAgIG1vZHVsZS5leHBvcnRzID0gZmFjdG9yeSh3aW5kb3csIHJlcXVpcmUoJy4vZmxpY2tpdHknKSwgcmVxdWlyZSgndW5pcG9pbnRlcicpLCByZXF1aXJlKCdmaXp6eS11aS11dGlscycpKTtcbiAgfSBlbHNlIHtcbiAgICAvLyBicm93c2VyIGdsb2JhbFxuICAgIGZhY3Rvcnkod2luZG93LCB3aW5kb3cuRmxpY2tpdHksIHdpbmRvdy5Vbmlwb2ludGVyLCB3aW5kb3cuZml6enlVSVV0aWxzKTtcbiAgfVxufSkod2luZG93LCBmdW5jdGlvbiBmYWN0b3J5KHdpbmRvdywgRmxpY2tpdHksIFVuaXBvaW50ZXIsIHV0aWxzKSB7XG4gIC8vIC0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tIFBhZ2VEb3RzIC0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tIC8vXG5cbiAgZnVuY3Rpb24gUGFnZURvdHMocGFyZW50KSB7XG4gICAgdGhpcy5wYXJlbnQgPSBwYXJlbnQ7XG4gICAgdGhpcy5fY3JlYXRlKCk7XG4gIH1cbiAgUGFnZURvdHMucHJvdG90eXBlID0gT2JqZWN0LmNyZWF0ZShVbmlwb2ludGVyLnByb3RvdHlwZSk7XG4gIFBhZ2VEb3RzLnByb3RvdHlwZS5fY3JlYXRlID0gZnVuY3Rpb24gKCkge1xuICAgIC8vIGNyZWF0ZSBob2xkZXIgZWxlbWVudFxuICAgIHRoaXMuaG9sZGVyID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnb2wnKTtcbiAgICB0aGlzLmhvbGRlci5jbGFzc05hbWUgPSAnZmxpY2tpdHktcGFnZS1kb3RzJztcbiAgICAvLyBjcmVhdGUgZG90cywgYXJyYXkgb2YgZWxlbWVudHNcbiAgICB0aGlzLmRvdHMgPSBbXTtcbiAgICAvLyBldmVudHNcbiAgICB0aGlzLmhhbmRsZUNsaWNrID0gdGhpcy5vbkNsaWNrLmJpbmQodGhpcyk7XG4gICAgdGhpcy5vbigncG9pbnRlckRvd24nLCB0aGlzLnBhcmVudC5jaGlsZFVJUG9pbnRlckRvd24uYmluZCh0aGlzLnBhcmVudCkpO1xuICB9O1xuICBQYWdlRG90cy5wcm90b3R5cGUuYWN0aXZhdGUgPSBmdW5jdGlvbiAoKSB7XG4gICAgdGhpcy5zZXREb3RzKCk7XG4gICAgdGhpcy5ob2xkZXIuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCB0aGlzLmhhbmRsZUNsaWNrKTtcbiAgICB0aGlzLmJpbmRTdGFydEV2ZW50KHRoaXMuaG9sZGVyKTtcbiAgICAvLyBhZGQgdG8gRE9NXG4gICAgdGhpcy5wYXJlbnQuZWxlbWVudC5hcHBlbmRDaGlsZCh0aGlzLmhvbGRlcik7XG4gIH07XG4gIFBhZ2VEb3RzLnByb3RvdHlwZS5kZWFjdGl2YXRlID0gZnVuY3Rpb24gKCkge1xuICAgIHRoaXMuaG9sZGVyLnJlbW92ZUV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgdGhpcy5oYW5kbGVDbGljayk7XG4gICAgdGhpcy51bmJpbmRTdGFydEV2ZW50KHRoaXMuaG9sZGVyKTtcbiAgICAvLyByZW1vdmUgZnJvbSBET01cbiAgICB0aGlzLnBhcmVudC5lbGVtZW50LnJlbW92ZUNoaWxkKHRoaXMuaG9sZGVyKTtcbiAgfTtcbiAgUGFnZURvdHMucHJvdG90eXBlLnNldERvdHMgPSBmdW5jdGlvbiAoKSB7XG4gICAgLy8gZ2V0IGRpZmZlcmVuY2UgYmV0d2VlbiBudW1iZXIgb2Ygc2xpZGVzIGFuZCBudW1iZXIgb2YgZG90c1xuICAgIHZhciBkZWx0YSA9IHRoaXMucGFyZW50LnNsaWRlcy5sZW5ndGggLSB0aGlzLmRvdHMubGVuZ3RoO1xuICAgIGlmIChkZWx0YSA+IDApIHtcbiAgICAgIHRoaXMuYWRkRG90cyhkZWx0YSk7XG4gICAgfSBlbHNlIGlmIChkZWx0YSA8IDApIHtcbiAgICAgIHRoaXMucmVtb3ZlRG90cygtZGVsdGEpO1xuICAgIH1cbiAgfTtcbiAgUGFnZURvdHMucHJvdG90eXBlLmFkZERvdHMgPSBmdW5jdGlvbiAoY291bnQpIHtcbiAgICB2YXIgZnJhZ21lbnQgPSBkb2N1bWVudC5jcmVhdGVEb2N1bWVudEZyYWdtZW50KCk7XG4gICAgdmFyIG5ld0RvdHMgPSBbXTtcbiAgICB2YXIgbGVuZ3RoID0gdGhpcy5kb3RzLmxlbmd0aDtcbiAgICB2YXIgbWF4ID0gbGVuZ3RoICsgY291bnQ7XG4gICAgZm9yICh2YXIgaSA9IGxlbmd0aDsgaSA8IG1heDsgaSsrKSB7XG4gICAgICB2YXIgZG90ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnbGknKTtcbiAgICAgIGRvdC5jbGFzc05hbWUgPSAnZG90JztcbiAgICAgIGRvdC5zZXRBdHRyaWJ1dGUoJ2FyaWEtbGFiZWwnLCAnUGFnZSBkb3QgJyArIChpICsgMSkpO1xuICAgICAgZnJhZ21lbnQuYXBwZW5kQ2hpbGQoZG90KTtcbiAgICAgIG5ld0RvdHMucHVzaChkb3QpO1xuICAgIH1cbiAgICB0aGlzLmhvbGRlci5hcHBlbmRDaGlsZChmcmFnbWVudCk7XG4gICAgdGhpcy5kb3RzID0gdGhpcy5kb3RzLmNvbmNhdChuZXdEb3RzKTtcbiAgfTtcbiAgUGFnZURvdHMucHJvdG90eXBlLnJlbW92ZURvdHMgPSBmdW5jdGlvbiAoY291bnQpIHtcbiAgICAvLyByZW1vdmUgZnJvbSB0aGlzLmRvdHMgY29sbGVjdGlvblxuICAgIHZhciByZW1vdmVEb3RzID0gdGhpcy5kb3RzLnNwbGljZSh0aGlzLmRvdHMubGVuZ3RoIC0gY291bnQsIGNvdW50KTtcbiAgICAvLyByZW1vdmUgZnJvbSBET01cbiAgICByZW1vdmVEb3RzLmZvckVhY2goZnVuY3Rpb24gKGRvdCkge1xuICAgICAgdGhpcy5ob2xkZXIucmVtb3ZlQ2hpbGQoZG90KTtcbiAgICB9LCB0aGlzKTtcbiAgfTtcbiAgUGFnZURvdHMucHJvdG90eXBlLnVwZGF0ZVNlbGVjdGVkID0gZnVuY3Rpb24gKCkge1xuICAgIC8vIHJlbW92ZSBzZWxlY3RlZCBjbGFzcyBvbiBwcmV2aW91c1xuICAgIGlmICh0aGlzLnNlbGVjdGVkRG90KSB7XG4gICAgICB0aGlzLnNlbGVjdGVkRG90LmNsYXNzTmFtZSA9ICdkb3QnO1xuICAgICAgdGhpcy5zZWxlY3RlZERvdC5yZW1vdmVBdHRyaWJ1dGUoJ2FyaWEtY3VycmVudCcpO1xuICAgIH1cbiAgICAvLyBkb24ndCBwcm9jZWVkIGlmIG5vIGRvdHNcbiAgICBpZiAoIXRoaXMuZG90cy5sZW5ndGgpIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgdGhpcy5zZWxlY3RlZERvdCA9IHRoaXMuZG90c1t0aGlzLnBhcmVudC5zZWxlY3RlZEluZGV4XTtcbiAgICB0aGlzLnNlbGVjdGVkRG90LmNsYXNzTmFtZSA9ICdkb3QgaXMtc2VsZWN0ZWQnO1xuICAgIHRoaXMuc2VsZWN0ZWREb3Quc2V0QXR0cmlidXRlKCdhcmlhLWN1cnJlbnQnLCAnc3RlcCcpO1xuICB9O1xuICBQYWdlRG90cy5wcm90b3R5cGUub25UYXAgPVxuICAvLyBvbGQgbWV0aG9kIG5hbWUsIGJhY2t3YXJkcy1jb21wYXRpYmxlXG4gIFBhZ2VEb3RzLnByb3RvdHlwZS5vbkNsaWNrID0gZnVuY3Rpb24gKGV2ZW50KSB7XG4gICAgdmFyIHRhcmdldCA9IGV2ZW50LnRhcmdldDtcbiAgICAvLyBvbmx5IGNhcmUgYWJvdXQgZG90IGNsaWNrc1xuICAgIGlmICh0YXJnZXQubm9kZU5hbWUgIT0gJ0xJJykge1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB0aGlzLnBhcmVudC51aUNoYW5nZSgpO1xuICAgIHZhciBpbmRleCA9IHRoaXMuZG90cy5pbmRleE9mKHRhcmdldCk7XG4gICAgdGhpcy5wYXJlbnQuc2VsZWN0KGluZGV4KTtcbiAgfTtcbiAgUGFnZURvdHMucHJvdG90eXBlLmRlc3Ryb3kgPSBmdW5jdGlvbiAoKSB7XG4gICAgdGhpcy5kZWFjdGl2YXRlKCk7XG4gICAgdGhpcy5hbGxPZmYoKTtcbiAgfTtcbiAgRmxpY2tpdHkuUGFnZURvdHMgPSBQYWdlRG90cztcblxuICAvLyAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLSBGbGlja2l0eSAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLSAvL1xuXG4gIHV0aWxzLmV4dGVuZChGbGlja2l0eS5kZWZhdWx0cywge1xuICAgIHBhZ2VEb3RzOiB0cnVlXG4gIH0pO1xuICBGbGlja2l0eS5jcmVhdGVNZXRob2RzLnB1c2goJ19jcmVhdGVQYWdlRG90cycpO1xuICB2YXIgcHJvdG8gPSBGbGlja2l0eS5wcm90b3R5cGU7XG4gIHByb3RvLl9jcmVhdGVQYWdlRG90cyA9IGZ1bmN0aW9uICgpIHtcbiAgICBpZiAoIXRoaXMub3B0aW9ucy5wYWdlRG90cykge1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB0aGlzLnBhZ2VEb3RzID0gbmV3IFBhZ2VEb3RzKHRoaXMpO1xuICAgIC8vIGV2ZW50c1xuICAgIHRoaXMub24oJ2FjdGl2YXRlJywgdGhpcy5hY3RpdmF0ZVBhZ2VEb3RzKTtcbiAgICB0aGlzLm9uKCdzZWxlY3QnLCB0aGlzLnVwZGF0ZVNlbGVjdGVkUGFnZURvdHMpO1xuICAgIHRoaXMub24oJ2NlbGxDaGFuZ2UnLCB0aGlzLnVwZGF0ZVBhZ2VEb3RzKTtcbiAgICB0aGlzLm9uKCdyZXNpemUnLCB0aGlzLnVwZGF0ZVBhZ2VEb3RzKTtcbiAgICB0aGlzLm9uKCdkZWFjdGl2YXRlJywgdGhpcy5kZWFjdGl2YXRlUGFnZURvdHMpO1xuICB9O1xuICBwcm90by5hY3RpdmF0ZVBhZ2VEb3RzID0gZnVuY3Rpb24gKCkge1xuICAgIHRoaXMucGFnZURvdHMuYWN0aXZhdGUoKTtcbiAgfTtcbiAgcHJvdG8udXBkYXRlU2VsZWN0ZWRQYWdlRG90cyA9IGZ1bmN0aW9uICgpIHtcbiAgICB0aGlzLnBhZ2VEb3RzLnVwZGF0ZVNlbGVjdGVkKCk7XG4gIH07XG4gIHByb3RvLnVwZGF0ZVBhZ2VEb3RzID0gZnVuY3Rpb24gKCkge1xuICAgIHRoaXMucGFnZURvdHMuc2V0RG90cygpO1xuICB9O1xuICBwcm90by5kZWFjdGl2YXRlUGFnZURvdHMgPSBmdW5jdGlvbiAoKSB7XG4gICAgdGhpcy5wYWdlRG90cy5kZWFjdGl2YXRlKCk7XG4gIH07XG5cbiAgLy8gLS0tLS0gIC0tLS0tIC8vXG5cbiAgRmxpY2tpdHkuUGFnZURvdHMgPSBQYWdlRG90cztcbiAgcmV0dXJuIEZsaWNraXR5O1xufSk7XG5cbi8vIHBsYXllciAmIGF1dG9QbGF5XG4oZnVuY3Rpb24gKHdpbmRvdywgZmFjdG9yeSkge1xuICAvLyB1bml2ZXJzYWwgbW9kdWxlIGRlZmluaXRpb25cbiAgaWYgKHR5cGVvZiBkZWZpbmUgPT0gJ2Z1bmN0aW9uJyAmJiBkZWZpbmUuYW1kKSB7XG4gICAgLy8gQU1EXG4gICAgZGVmaW5lKCdmbGlja2l0eS9qcy9wbGF5ZXInLCBbJ2V2LWVtaXR0ZXIvZXYtZW1pdHRlcicsICdmaXp6eS11aS11dGlscy91dGlscycsICcuL2ZsaWNraXR5J10sIGZ1bmN0aW9uIChFdkVtaXR0ZXIsIHV0aWxzLCBGbGlja2l0eSkge1xuICAgICAgcmV0dXJuIGZhY3RvcnkoRXZFbWl0dGVyLCB1dGlscywgRmxpY2tpdHkpO1xuICAgIH0pO1xuICB9IGVsc2UgaWYgKCh0eXBlb2YgbW9kdWxlID09PSBcInVuZGVmaW5lZFwiID8gXCJ1bmRlZmluZWRcIiA6IF90eXBlb2YobW9kdWxlKSkgPT0gJ29iamVjdCcgJiYgbW9kdWxlLmV4cG9ydHMpIHtcbiAgICAvLyBDb21tb25KU1xuICAgIG1vZHVsZS5leHBvcnRzID0gZmFjdG9yeShyZXF1aXJlKCdldi1lbWl0dGVyJyksIHJlcXVpcmUoJ2Zpenp5LXVpLXV0aWxzJyksIHJlcXVpcmUoJy4vZmxpY2tpdHknKSk7XG4gIH0gZWxzZSB7XG4gICAgLy8gYnJvd3NlciBnbG9iYWxcbiAgICBmYWN0b3J5KHdpbmRvdy5FdkVtaXR0ZXIsIHdpbmRvdy5maXp6eVVJVXRpbHMsIHdpbmRvdy5GbGlja2l0eSk7XG4gIH1cbn0pKHdpbmRvdywgZnVuY3Rpb24gZmFjdG9yeShFdkVtaXR0ZXIsIHV0aWxzLCBGbGlja2l0eSkge1xuICAvLyAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLSBQbGF5ZXIgLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0gLy9cblxuICBmdW5jdGlvbiBQbGF5ZXIocGFyZW50KSB7XG4gICAgdGhpcy5wYXJlbnQgPSBwYXJlbnQ7XG4gICAgdGhpcy5zdGF0ZSA9ICdzdG9wcGVkJztcbiAgICAvLyB2aXNpYmlsaXR5IGNoYW5nZSBldmVudCBoYW5kbGVyXG4gICAgdGhpcy5vblZpc2liaWxpdHlDaGFuZ2UgPSB0aGlzLnZpc2liaWxpdHlDaGFuZ2UuYmluZCh0aGlzKTtcbiAgICB0aGlzLm9uVmlzaWJpbGl0eVBsYXkgPSB0aGlzLnZpc2liaWxpdHlQbGF5LmJpbmQodGhpcyk7XG4gIH1cbiAgUGxheWVyLnByb3RvdHlwZSA9IE9iamVjdC5jcmVhdGUoRXZFbWl0dGVyLnByb3RvdHlwZSk7XG5cbiAgLy8gc3RhcnQgcGxheVxuICBQbGF5ZXIucHJvdG90eXBlLnBsYXkgPSBmdW5jdGlvbiAoKSB7XG4gICAgaWYgKHRoaXMuc3RhdGUgPT0gJ3BsYXlpbmcnKSB7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIC8vIGRvIG5vdCBwbGF5IGlmIHBhZ2UgaXMgaGlkZGVuLCBzdGFydCBwbGF5aW5nIHdoZW4gcGFnZSBpcyB2aXNpYmxlXG4gICAgdmFyIGlzUGFnZUhpZGRlbiA9IGRvY3VtZW50LmhpZGRlbjtcbiAgICBpZiAoaXNQYWdlSGlkZGVuKSB7XG4gICAgICBkb2N1bWVudC5hZGRFdmVudExpc3RlbmVyKCd2aXNpYmlsaXR5Y2hhbmdlJywgdGhpcy5vblZpc2liaWxpdHlQbGF5KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgdGhpcy5zdGF0ZSA9ICdwbGF5aW5nJztcbiAgICAvLyBsaXN0ZW4gdG8gdmlzaWJpbGl0eSBjaGFuZ2VcbiAgICBkb2N1bWVudC5hZGRFdmVudExpc3RlbmVyKCd2aXNpYmlsaXR5Y2hhbmdlJywgdGhpcy5vblZpc2liaWxpdHlDaGFuZ2UpO1xuICAgIC8vIHN0YXJ0IHRpY2tpbmdcbiAgICB0aGlzLnRpY2soKTtcbiAgfTtcbiAgUGxheWVyLnByb3RvdHlwZS50aWNrID0gZnVuY3Rpb24gKCkge1xuICAgIC8vIGRvIG5vdCB0aWNrIGlmIG5vdCBwbGF5aW5nXG4gICAgaWYgKHRoaXMuc3RhdGUgIT0gJ3BsYXlpbmcnKSB7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHZhciB0aW1lID0gdGhpcy5wYXJlbnQub3B0aW9ucy5hdXRvUGxheTtcbiAgICAvLyBkZWZhdWx0IHRvIDMgc2Vjb25kc1xuICAgIHRpbWUgPSB0eXBlb2YgdGltZSA9PSAnbnVtYmVyJyA/IHRpbWUgOiAzMDAwO1xuICAgIHZhciBfdGhpcyA9IHRoaXM7XG4gICAgLy8gSEFDSzogcmVzZXQgdGlja3MgaWYgc3RvcHBlZCBhbmQgc3RhcnRlZCB3aXRoaW4gaW50ZXJ2YWxcbiAgICB0aGlzLmNsZWFyKCk7XG4gICAgdGhpcy50aW1lb3V0ID0gc2V0VGltZW91dChmdW5jdGlvbiAoKSB7XG4gICAgICBfdGhpcy5wYXJlbnQubmV4dCh0cnVlKTtcbiAgICAgIF90aGlzLnRpY2soKTtcbiAgICB9LCB0aW1lKTtcbiAgfTtcbiAgUGxheWVyLnByb3RvdHlwZS5zdG9wID0gZnVuY3Rpb24gKCkge1xuICAgIHRoaXMuc3RhdGUgPSAnc3RvcHBlZCc7XG4gICAgdGhpcy5jbGVhcigpO1xuICAgIC8vIHJlbW92ZSB2aXNpYmlsaXR5IGNoYW5nZSBldmVudFxuICAgIGRvY3VtZW50LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ3Zpc2liaWxpdHljaGFuZ2UnLCB0aGlzLm9uVmlzaWJpbGl0eUNoYW5nZSk7XG4gIH07XG4gIFBsYXllci5wcm90b3R5cGUuY2xlYXIgPSBmdW5jdGlvbiAoKSB7XG4gICAgY2xlYXJUaW1lb3V0KHRoaXMudGltZW91dCk7XG4gIH07XG4gIFBsYXllci5wcm90b3R5cGUucGF1c2UgPSBmdW5jdGlvbiAoKSB7XG4gICAgaWYgKHRoaXMuc3RhdGUgPT0gJ3BsYXlpbmcnKSB7XG4gICAgICB0aGlzLnN0YXRlID0gJ3BhdXNlZCc7XG4gICAgICB0aGlzLmNsZWFyKCk7XG4gICAgfVxuICB9O1xuICBQbGF5ZXIucHJvdG90eXBlLnVucGF1c2UgPSBmdW5jdGlvbiAoKSB7XG4gICAgLy8gcmUtc3RhcnQgcGxheSBpZiBwYXVzZWRcbiAgICBpZiAodGhpcy5zdGF0ZSA9PSAncGF1c2VkJykge1xuICAgICAgdGhpcy5wbGF5KCk7XG4gICAgfVxuICB9O1xuXG4gIC8vIHBhdXNlIGlmIHBhZ2UgdmlzaWJpbGl0eSBpcyBoaWRkZW4sIHVucGF1c2UgaWYgdmlzaWJsZVxuICBQbGF5ZXIucHJvdG90eXBlLnZpc2liaWxpdHlDaGFuZ2UgPSBmdW5jdGlvbiAoKSB7XG4gICAgdmFyIGlzUGFnZUhpZGRlbiA9IGRvY3VtZW50LmhpZGRlbjtcbiAgICB0aGlzW2lzUGFnZUhpZGRlbiA/ICdwYXVzZScgOiAndW5wYXVzZSddKCk7XG4gIH07XG4gIFBsYXllci5wcm90b3R5cGUudmlzaWJpbGl0eVBsYXkgPSBmdW5jdGlvbiAoKSB7XG4gICAgdGhpcy5wbGF5KCk7XG4gICAgZG9jdW1lbnQucmVtb3ZlRXZlbnRMaXN0ZW5lcigndmlzaWJpbGl0eWNoYW5nZScsIHRoaXMub25WaXNpYmlsaXR5UGxheSk7XG4gIH07XG5cbiAgLy8gLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0gRmxpY2tpdHkgLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0gLy9cblxuICB1dGlscy5leHRlbmQoRmxpY2tpdHkuZGVmYXVsdHMsIHtcbiAgICBwYXVzZUF1dG9QbGF5T25Ib3ZlcjogdHJ1ZVxuICB9KTtcbiAgRmxpY2tpdHkuY3JlYXRlTWV0aG9kcy5wdXNoKCdfY3JlYXRlUGxheWVyJyk7XG4gIHZhciBwcm90byA9IEZsaWNraXR5LnByb3RvdHlwZTtcbiAgcHJvdG8uX2NyZWF0ZVBsYXllciA9IGZ1bmN0aW9uICgpIHtcbiAgICB0aGlzLnBsYXllciA9IG5ldyBQbGF5ZXIodGhpcyk7XG4gICAgdGhpcy5vbignYWN0aXZhdGUnLCB0aGlzLmFjdGl2YXRlUGxheWVyKTtcbiAgICB0aGlzLm9uKCd1aUNoYW5nZScsIHRoaXMuc3RvcFBsYXllcik7XG4gICAgdGhpcy5vbigncG9pbnRlckRvd24nLCB0aGlzLnN0b3BQbGF5ZXIpO1xuICAgIHRoaXMub24oJ2RlYWN0aXZhdGUnLCB0aGlzLmRlYWN0aXZhdGVQbGF5ZXIpO1xuICB9O1xuICBwcm90by5hY3RpdmF0ZVBsYXllciA9IGZ1bmN0aW9uICgpIHtcbiAgICBpZiAoIXRoaXMub3B0aW9ucy5hdXRvUGxheSkge1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB0aGlzLnBsYXllci5wbGF5KCk7XG4gICAgdGhpcy5lbGVtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ21vdXNlZW50ZXInLCB0aGlzKTtcbiAgfTtcblxuICAvLyBQbGF5ZXIgQVBJLCBkb24ndCBoYXRlIHRoZSAuLi4gdGhhbmtzIEkga25vdyB3aGVyZSB0aGUgZG9vciBpc1xuXG4gIHByb3RvLnBsYXlQbGF5ZXIgPSBmdW5jdGlvbiAoKSB7XG4gICAgdGhpcy5wbGF5ZXIucGxheSgpO1xuICB9O1xuICBwcm90by5zdG9wUGxheWVyID0gZnVuY3Rpb24gKCkge1xuICAgIHRoaXMucGxheWVyLnN0b3AoKTtcbiAgfTtcbiAgcHJvdG8ucGF1c2VQbGF5ZXIgPSBmdW5jdGlvbiAoKSB7XG4gICAgdGhpcy5wbGF5ZXIucGF1c2UoKTtcbiAgfTtcbiAgcHJvdG8udW5wYXVzZVBsYXllciA9IGZ1bmN0aW9uICgpIHtcbiAgICB0aGlzLnBsYXllci51bnBhdXNlKCk7XG4gIH07XG4gIHByb3RvLmRlYWN0aXZhdGVQbGF5ZXIgPSBmdW5jdGlvbiAoKSB7XG4gICAgdGhpcy5wbGF5ZXIuc3RvcCgpO1xuICAgIHRoaXMuZWxlbWVudC5yZW1vdmVFdmVudExpc3RlbmVyKCdtb3VzZWVudGVyJywgdGhpcyk7XG4gIH07XG5cbiAgLy8gLS0tLS0gbW91c2VlbnRlci9sZWF2ZSAtLS0tLSAvL1xuXG4gIC8vIHBhdXNlIGF1dG8tcGxheSBvbiBob3ZlclxuICBwcm90by5vbm1vdXNlZW50ZXIgPSBmdW5jdGlvbiAoKSB7XG4gICAgaWYgKCF0aGlzLm9wdGlvbnMucGF1c2VBdXRvUGxheU9uSG92ZXIpIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgdGhpcy5wbGF5ZXIucGF1c2UoKTtcbiAgICB0aGlzLmVsZW1lbnQuYWRkRXZlbnRMaXN0ZW5lcignbW91c2VsZWF2ZScsIHRoaXMpO1xuICB9O1xuXG4gIC8vIHJlc3VtZSBhdXRvLXBsYXkgb24gaG92ZXIgb2ZmXG4gIHByb3RvLm9ubW91c2VsZWF2ZSA9IGZ1bmN0aW9uICgpIHtcbiAgICB0aGlzLnBsYXllci51bnBhdXNlKCk7XG4gICAgdGhpcy5lbGVtZW50LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ21vdXNlbGVhdmUnLCB0aGlzKTtcbiAgfTtcblxuICAvLyAtLS0tLSAgLS0tLS0gLy9cblxuICBGbGlja2l0eS5QbGF5ZXIgPSBQbGF5ZXI7XG4gIHJldHVybiBGbGlja2l0eTtcbn0pO1xuXG4vLyBhZGQsIHJlbW92ZSBjZWxsXG4oZnVuY3Rpb24gKHdpbmRvdywgZmFjdG9yeSkge1xuICAvLyB1bml2ZXJzYWwgbW9kdWxlIGRlZmluaXRpb25cbiAgaWYgKHR5cGVvZiBkZWZpbmUgPT0gJ2Z1bmN0aW9uJyAmJiBkZWZpbmUuYW1kKSB7XG4gICAgLy8gQU1EXG4gICAgZGVmaW5lKCdmbGlja2l0eS9qcy9hZGQtcmVtb3ZlLWNlbGwnLCBbJy4vZmxpY2tpdHknLCAnZml6enktdWktdXRpbHMvdXRpbHMnXSwgZnVuY3Rpb24gKEZsaWNraXR5LCB1dGlscykge1xuICAgICAgcmV0dXJuIGZhY3Rvcnkod2luZG93LCBGbGlja2l0eSwgdXRpbHMpO1xuICAgIH0pO1xuICB9IGVsc2UgaWYgKCh0eXBlb2YgbW9kdWxlID09PSBcInVuZGVmaW5lZFwiID8gXCJ1bmRlZmluZWRcIiA6IF90eXBlb2YobW9kdWxlKSkgPT0gJ29iamVjdCcgJiYgbW9kdWxlLmV4cG9ydHMpIHtcbiAgICAvLyBDb21tb25KU1xuICAgIG1vZHVsZS5leHBvcnRzID0gZmFjdG9yeSh3aW5kb3csIHJlcXVpcmUoJy4vZmxpY2tpdHknKSwgcmVxdWlyZSgnZml6enktdWktdXRpbHMnKSk7XG4gIH0gZWxzZSB7XG4gICAgLy8gYnJvd3NlciBnbG9iYWxcbiAgICBmYWN0b3J5KHdpbmRvdywgd2luZG93LkZsaWNraXR5LCB3aW5kb3cuZml6enlVSVV0aWxzKTtcbiAgfVxufSkod2luZG93LCBmdW5jdGlvbiBmYWN0b3J5KHdpbmRvdywgRmxpY2tpdHksIHV0aWxzKSB7XG4gIC8vIGFwcGVuZCBjZWxscyB0byBhIGRvY3VtZW50IGZyYWdtZW50XG4gIGZ1bmN0aW9uIGdldENlbGxzRnJhZ21lbnQoY2VsbHMpIHtcbiAgICB2YXIgZnJhZ21lbnQgPSBkb2N1bWVudC5jcmVhdGVEb2N1bWVudEZyYWdtZW50KCk7XG4gICAgY2VsbHMuZm9yRWFjaChmdW5jdGlvbiAoY2VsbCkge1xuICAgICAgZnJhZ21lbnQuYXBwZW5kQ2hpbGQoY2VsbC5lbGVtZW50KTtcbiAgICB9KTtcbiAgICByZXR1cm4gZnJhZ21lbnQ7XG4gIH1cblxuICAvLyAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLSBhZGQvcmVtb3ZlIGNlbGwgcHJvdG90eXBlIC0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tIC8vXG5cbiAgdmFyIHByb3RvID0gRmxpY2tpdHkucHJvdG90eXBlO1xuXG4gIC8qKlxuICAgKiBJbnNlcnQsIHByZXBlbmQsIG9yIGFwcGVuZCBjZWxsc1xuICAgKiBAcGFyYW0ge1tFbGVtZW50LCBBcnJheSwgTm9kZUxpc3RdfSBlbGVtcyAtIEVsZW1lbnRzIHRvIGluc2VydFxuICAgKiBAcGFyYW0ge0ludGVnZXJ9IGluZGV4IC0gWmVyby1iYXNlZCBudW1iZXIgdG8gaW5zZXJ0XG4gICAqL1xuICBwcm90by5pbnNlcnQgPSBmdW5jdGlvbiAoZWxlbXMsIGluZGV4KSB7XG4gICAgdmFyIGNlbGxzID0gdGhpcy5fbWFrZUNlbGxzKGVsZW1zKTtcbiAgICBpZiAoIWNlbGxzIHx8ICFjZWxscy5sZW5ndGgpIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgdmFyIGxlbiA9IHRoaXMuY2VsbHMubGVuZ3RoO1xuICAgIC8vIGRlZmF1bHQgdG8gYXBwZW5kXG4gICAgaW5kZXggPSBpbmRleCA9PT0gdW5kZWZpbmVkID8gbGVuIDogaW5kZXg7XG4gICAgLy8gYWRkIGNlbGxzIHdpdGggZG9jdW1lbnQgZnJhZ21lbnRcbiAgICB2YXIgZnJhZ21lbnQgPSBnZXRDZWxsc0ZyYWdtZW50KGNlbGxzKTtcbiAgICAvLyBhcHBlbmQgdG8gc2xpZGVyXG4gICAgdmFyIGlzQXBwZW5kID0gaW5kZXggPT0gbGVuO1xuICAgIGlmIChpc0FwcGVuZCkge1xuICAgICAgdGhpcy5zbGlkZXIuYXBwZW5kQ2hpbGQoZnJhZ21lbnQpO1xuICAgIH0gZWxzZSB7XG4gICAgICB2YXIgaW5zZXJ0Q2VsbEVsZW1lbnQgPSB0aGlzLmNlbGxzW2luZGV4XS5lbGVtZW50O1xuICAgICAgdGhpcy5zbGlkZXIuaW5zZXJ0QmVmb3JlKGZyYWdtZW50LCBpbnNlcnRDZWxsRWxlbWVudCk7XG4gICAgfVxuICAgIC8vIGFkZCB0byB0aGlzLmNlbGxzXG4gICAgaWYgKGluZGV4ID09PSAwKSB7XG4gICAgICAvLyBwcmVwZW5kLCBhZGQgdG8gc3RhcnRcbiAgICAgIHRoaXMuY2VsbHMgPSBjZWxscy5jb25jYXQodGhpcy5jZWxscyk7XG4gICAgfSBlbHNlIGlmIChpc0FwcGVuZCkge1xuICAgICAgLy8gYXBwZW5kLCBhZGQgdG8gZW5kXG4gICAgICB0aGlzLmNlbGxzID0gdGhpcy5jZWxscy5jb25jYXQoY2VsbHMpO1xuICAgIH0gZWxzZSB7XG4gICAgICAvLyBpbnNlcnQgaW4gdGhpcy5jZWxsc1xuICAgICAgdmFyIGVuZENlbGxzID0gdGhpcy5jZWxscy5zcGxpY2UoaW5kZXgsIGxlbiAtIGluZGV4KTtcbiAgICAgIHRoaXMuY2VsbHMgPSB0aGlzLmNlbGxzLmNvbmNhdChjZWxscykuY29uY2F0KGVuZENlbGxzKTtcbiAgICB9XG4gICAgdGhpcy5fc2l6ZUNlbGxzKGNlbGxzKTtcbiAgICB0aGlzLmNlbGxDaGFuZ2UoaW5kZXgsIHRydWUpO1xuICB9O1xuICBwcm90by5hcHBlbmQgPSBmdW5jdGlvbiAoZWxlbXMpIHtcbiAgICB0aGlzLmluc2VydChlbGVtcywgdGhpcy5jZWxscy5sZW5ndGgpO1xuICB9O1xuICBwcm90by5wcmVwZW5kID0gZnVuY3Rpb24gKGVsZW1zKSB7XG4gICAgdGhpcy5pbnNlcnQoZWxlbXMsIDApO1xuICB9O1xuXG4gIC8qKlxuICAgKiBSZW1vdmUgY2VsbHNcbiAgICogQHBhcmFtIHtbRWxlbWVudCwgQXJyYXksIE5vZGVMaXN0XX0gZWxlbXMgLSBFTGVtZW50cyB0byByZW1vdmVcbiAgICovXG4gIHByb3RvLnJlbW92ZSA9IGZ1bmN0aW9uIChlbGVtcykge1xuICAgIHZhciBjZWxscyA9IHRoaXMuZ2V0Q2VsbHMoZWxlbXMpO1xuICAgIGlmICghY2VsbHMgfHwgIWNlbGxzLmxlbmd0aCkge1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB2YXIgbWluQ2VsbEluZGV4ID0gdGhpcy5jZWxscy5sZW5ndGggLSAxO1xuICAgIC8vIHJlbW92ZSBjZWxscyBmcm9tIGNvbGxlY3Rpb24gJiBET01cbiAgICBjZWxscy5mb3JFYWNoKGZ1bmN0aW9uIChjZWxsKSB7XG4gICAgICBjZWxsLnJlbW92ZSgpO1xuICAgICAgdmFyIGluZGV4ID0gdGhpcy5jZWxscy5pbmRleE9mKGNlbGwpO1xuICAgICAgbWluQ2VsbEluZGV4ID0gTWF0aC5taW4oaW5kZXgsIG1pbkNlbGxJbmRleCk7XG4gICAgICB1dGlscy5yZW1vdmVGcm9tKHRoaXMuY2VsbHMsIGNlbGwpO1xuICAgIH0sIHRoaXMpO1xuICAgIHRoaXMuY2VsbENoYW5nZShtaW5DZWxsSW5kZXgsIHRydWUpO1xuICB9O1xuXG4gIC8qKlxuICAgKiBsb2dpYyB0byBiZSBydW4gYWZ0ZXIgYSBjZWxsJ3Mgc2l6ZSBjaGFuZ2VzXG4gICAqIEBwYXJhbSB7RWxlbWVudH0gZWxlbSAtIGNlbGwncyBlbGVtZW50XG4gICAqL1xuICBwcm90by5jZWxsU2l6ZUNoYW5nZSA9IGZ1bmN0aW9uIChlbGVtKSB7XG4gICAgdmFyIGNlbGwgPSB0aGlzLmdldENlbGwoZWxlbSk7XG4gICAgaWYgKCFjZWxsKSB7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNlbGwuZ2V0U2l6ZSgpO1xuICAgIHZhciBpbmRleCA9IHRoaXMuY2VsbHMuaW5kZXhPZihjZWxsKTtcbiAgICB0aGlzLmNlbGxDaGFuZ2UoaW5kZXgpO1xuICB9O1xuXG4gIC8qKlxuICAgKiBsb2dpYyBhbnkgdGltZSBhIGNlbGwgaXMgY2hhbmdlZDogYWRkZWQsIHJlbW92ZWQsIG9yIHNpemUgY2hhbmdlZFxuICAgKiBAcGFyYW0ge0ludGVnZXJ9IGNoYW5nZWRDZWxsSW5kZXggLSBpbmRleCBvZiB0aGUgY2hhbmdlZCBjZWxsLCBvcHRpb25hbFxuICAgKiBAcGFyYW0ge0Jvb2xlYW59IGlzUG9zaXRpb25pbmdTbGlkZXIgLSBQb3NpdGlvbnMgc2xpZGVyIGFmdGVyIHNlbGVjdGlvblxuICAgKi9cbiAgcHJvdG8uY2VsbENoYW5nZSA9IGZ1bmN0aW9uIChjaGFuZ2VkQ2VsbEluZGV4LCBpc1Bvc2l0aW9uaW5nU2xpZGVyKSB7XG4gICAgdmFyIHByZXZTZWxlY3RlZEVsZW0gPSB0aGlzLnNlbGVjdGVkRWxlbWVudDtcbiAgICB0aGlzLl9wb3NpdGlvbkNlbGxzKGNoYW5nZWRDZWxsSW5kZXgpO1xuICAgIHRoaXMuX2dldFdyYXBTaGlmdENlbGxzKCk7XG4gICAgdGhpcy5zZXRHYWxsZXJ5U2l6ZSgpO1xuICAgIC8vIHVwZGF0ZSBzZWxlY3RlZEluZGV4XG4gICAgLy8gdHJ5IHRvIG1haW50YWluIHBvc2l0aW9uICYgc2VsZWN0IHByZXZpb3VzIHNlbGVjdGVkIGVsZW1lbnRcbiAgICB2YXIgY2VsbCA9IHRoaXMuZ2V0Q2VsbChwcmV2U2VsZWN0ZWRFbGVtKTtcbiAgICBpZiAoY2VsbCkge1xuICAgICAgdGhpcy5zZWxlY3RlZEluZGV4ID0gdGhpcy5nZXRDZWxsU2xpZGVJbmRleChjZWxsKTtcbiAgICB9XG4gICAgdGhpcy5zZWxlY3RlZEluZGV4ID0gTWF0aC5taW4odGhpcy5zbGlkZXMubGVuZ3RoIC0gMSwgdGhpcy5zZWxlY3RlZEluZGV4KTtcbiAgICB0aGlzLmVtaXRFdmVudCgnY2VsbENoYW5nZScsIFtjaGFuZ2VkQ2VsbEluZGV4XSk7XG4gICAgLy8gcG9zaXRpb24gc2xpZGVyXG4gICAgdGhpcy5zZWxlY3QodGhpcy5zZWxlY3RlZEluZGV4KTtcbiAgICAvLyBkbyBub3QgcG9zaXRpb24gc2xpZGVyIGFmdGVyIGxhenkgbG9hZFxuICAgIGlmIChpc1Bvc2l0aW9uaW5nU2xpZGVyKSB7XG4gICAgICB0aGlzLnBvc2l0aW9uU2xpZGVyQXRTZWxlY3RlZCgpO1xuICAgIH1cbiAgfTtcblxuICAvLyAtLS0tLSAgLS0tLS0gLy9cblxuICByZXR1cm4gRmxpY2tpdHk7XG59KTtcblxuLy8gbGF6eWxvYWRcbihmdW5jdGlvbiAod2luZG93LCBmYWN0b3J5KSB7XG4gIC8vIHVuaXZlcnNhbCBtb2R1bGUgZGVmaW5pdGlvblxuICBpZiAodHlwZW9mIGRlZmluZSA9PSAnZnVuY3Rpb24nICYmIGRlZmluZS5hbWQpIHtcbiAgICAvLyBBTURcbiAgICBkZWZpbmUoJ2ZsaWNraXR5L2pzL2xhenlsb2FkJywgWycuL2ZsaWNraXR5JywgJ2Zpenp5LXVpLXV0aWxzL3V0aWxzJ10sIGZ1bmN0aW9uIChGbGlja2l0eSwgdXRpbHMpIHtcbiAgICAgIHJldHVybiBmYWN0b3J5KHdpbmRvdywgRmxpY2tpdHksIHV0aWxzKTtcbiAgICB9KTtcbiAgfSBlbHNlIGlmICgodHlwZW9mIG1vZHVsZSA9PT0gXCJ1bmRlZmluZWRcIiA/IFwidW5kZWZpbmVkXCIgOiBfdHlwZW9mKG1vZHVsZSkpID09ICdvYmplY3QnICYmIG1vZHVsZS5leHBvcnRzKSB7XG4gICAgLy8gQ29tbW9uSlNcbiAgICBtb2R1bGUuZXhwb3J0cyA9IGZhY3Rvcnkod2luZG93LCByZXF1aXJlKCcuL2ZsaWNraXR5JyksIHJlcXVpcmUoJ2Zpenp5LXVpLXV0aWxzJykpO1xuICB9IGVsc2Uge1xuICAgIC8vIGJyb3dzZXIgZ2xvYmFsXG4gICAgZmFjdG9yeSh3aW5kb3csIHdpbmRvdy5GbGlja2l0eSwgd2luZG93LmZpenp5VUlVdGlscyk7XG4gIH1cbn0pKHdpbmRvdywgZnVuY3Rpb24gZmFjdG9yeSh3aW5kb3csIEZsaWNraXR5LCB1dGlscykge1xuICAndXNlIHN0cmljdCc7XG5cbiAgRmxpY2tpdHkuY3JlYXRlTWV0aG9kcy5wdXNoKCdfY3JlYXRlTGF6eWxvYWQnKTtcbiAgdmFyIHByb3RvID0gRmxpY2tpdHkucHJvdG90eXBlO1xuICBwcm90by5fY3JlYXRlTGF6eWxvYWQgPSBmdW5jdGlvbiAoKSB7XG4gICAgdGhpcy5vbignc2VsZWN0JywgdGhpcy5sYXp5TG9hZCk7XG4gIH07XG4gIHByb3RvLmxhenlMb2FkID0gZnVuY3Rpb24gKCkge1xuICAgIHZhciBsYXp5TG9hZCA9IHRoaXMub3B0aW9ucy5sYXp5TG9hZDtcbiAgICBpZiAoIWxhenlMb2FkKSB7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIC8vIGdldCBhZGphY2VudCBjZWxscywgdXNlIGxhenlMb2FkIG9wdGlvbiBmb3IgYWRqYWNlbnQgY291bnRcbiAgICB2YXIgYWRqQ291bnQgPSB0eXBlb2YgbGF6eUxvYWQgPT0gJ251bWJlcicgPyBsYXp5TG9hZCA6IDA7XG4gICAgdmFyIGNlbGxFbGVtcyA9IHRoaXMuZ2V0QWRqYWNlbnRDZWxsRWxlbWVudHMoYWRqQ291bnQpO1xuICAgIC8vIGdldCBsYXp5IGltYWdlcyBpbiB0aG9zZSBjZWxsc1xuICAgIHZhciBsYXp5SW1hZ2VzID0gW107XG4gICAgY2VsbEVsZW1zLmZvckVhY2goZnVuY3Rpb24gKGNlbGxFbGVtKSB7XG4gICAgICB2YXIgbGF6eUNlbGxJbWFnZXMgPSBnZXRDZWxsTGF6eUltYWdlcyhjZWxsRWxlbSk7XG4gICAgICBsYXp5SW1hZ2VzID0gbGF6eUltYWdlcy5jb25jYXQobGF6eUNlbGxJbWFnZXMpO1xuICAgIH0pO1xuICAgIC8vIGxvYWQgbGF6eSBpbWFnZXNcbiAgICBsYXp5SW1hZ2VzLmZvckVhY2goZnVuY3Rpb24gKGltZykge1xuICAgICAgbmV3IExhenlMb2FkZXIoaW1nLCB0aGlzKTtcbiAgICB9LCB0aGlzKTtcbiAgfTtcbiAgZnVuY3Rpb24gZ2V0Q2VsbExhenlJbWFnZXMoY2VsbEVsZW0pIHtcbiAgICAvLyBjaGVjayBpZiBjZWxsIGVsZW1lbnQgaXMgbGF6eSBpbWFnZVxuICAgIGlmIChjZWxsRWxlbS5ub2RlTmFtZSA9PSAnSU1HJykge1xuICAgICAgdmFyIGxhenlsb2FkQXR0ciA9IGNlbGxFbGVtLmdldEF0dHJpYnV0ZSgnZGF0YS1mbGlja2l0eS1sYXp5bG9hZCcpO1xuICAgICAgdmFyIHNyY0F0dHIgPSBjZWxsRWxlbS5nZXRBdHRyaWJ1dGUoJ2RhdGEtZmxpY2tpdHktbGF6eWxvYWQtc3JjJyk7XG4gICAgICB2YXIgc3Jjc2V0QXR0ciA9IGNlbGxFbGVtLmdldEF0dHJpYnV0ZSgnZGF0YS1mbGlja2l0eS1sYXp5bG9hZC1zcmNzZXQnKTtcbiAgICAgIGlmIChsYXp5bG9hZEF0dHIgfHwgc3JjQXR0ciB8fCBzcmNzZXRBdHRyKSB7XG4gICAgICAgIHJldHVybiBbY2VsbEVsZW1dO1xuICAgICAgfVxuICAgIH1cbiAgICAvLyBzZWxlY3QgbGF6eSBpbWFnZXMgaW4gY2VsbFxuICAgIHZhciBsYXp5U2VsZWN0b3IgPSAnaW1nW2RhdGEtZmxpY2tpdHktbGF6eWxvYWRdLCAnICsgJ2ltZ1tkYXRhLWZsaWNraXR5LWxhenlsb2FkLXNyY10sIGltZ1tkYXRhLWZsaWNraXR5LWxhenlsb2FkLXNyY3NldF0nO1xuICAgIHZhciBpbWdzID0gY2VsbEVsZW0ucXVlcnlTZWxlY3RvckFsbChsYXp5U2VsZWN0b3IpO1xuICAgIHJldHVybiB1dGlscy5tYWtlQXJyYXkoaW1ncyk7XG4gIH1cblxuICAvLyAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLSBMYXp5TG9hZGVyIC0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tIC8vXG5cbiAgLyoqXG4gICAqIGNsYXNzIHRvIGhhbmRsZSBsb2FkaW5nIGltYWdlc1xuICAgKiBAcGFyYW0ge0ltYWdlfSBpbWcgLSBJbWFnZSBlbGVtZW50XG4gICAqIEBwYXJhbSB7RmxpY2tpdHl9IGZsaWNraXR5IC0gRmxpY2tpdHkgaW5zdGFuY2VcbiAgICovXG4gIGZ1bmN0aW9uIExhenlMb2FkZXIoaW1nLCBmbGlja2l0eSkge1xuICAgIHRoaXMuaW1nID0gaW1nO1xuICAgIHRoaXMuZmxpY2tpdHkgPSBmbGlja2l0eTtcbiAgICB0aGlzLmxvYWQoKTtcbiAgfVxuICBMYXp5TG9hZGVyLnByb3RvdHlwZS5oYW5kbGVFdmVudCA9IHV0aWxzLmhhbmRsZUV2ZW50O1xuICBMYXp5TG9hZGVyLnByb3RvdHlwZS5sb2FkID0gZnVuY3Rpb24gKCkge1xuICAgIHRoaXMuaW1nLmFkZEV2ZW50TGlzdGVuZXIoJ2xvYWQnLCB0aGlzKTtcbiAgICB0aGlzLmltZy5hZGRFdmVudExpc3RlbmVyKCdlcnJvcicsIHRoaXMpO1xuICAgIC8vIGdldCBzcmMgJiBzcmNzZXRcbiAgICB2YXIgc3JjID0gdGhpcy5pbWcuZ2V0QXR0cmlidXRlKCdkYXRhLWZsaWNraXR5LWxhenlsb2FkJykgfHwgdGhpcy5pbWcuZ2V0QXR0cmlidXRlKCdkYXRhLWZsaWNraXR5LWxhenlsb2FkLXNyYycpO1xuICAgIHZhciBzcmNzZXQgPSB0aGlzLmltZy5nZXRBdHRyaWJ1dGUoJ2RhdGEtZmxpY2tpdHktbGF6eWxvYWQtc3Jjc2V0Jyk7XG4gICAgLy8gc2V0IHNyYyAmIHNlcnNldFxuICAgIHRoaXMuaW1nLnNyYyA9IHNyYztcbiAgICBpZiAoc3Jjc2V0KSB7XG4gICAgICB0aGlzLmltZy5zZXRBdHRyaWJ1dGUoJ3NyY3NldCcsIHNyY3NldCk7XG4gICAgfVxuICAgIC8vIHJlbW92ZSBhdHRyXG4gICAgdGhpcy5pbWcucmVtb3ZlQXR0cmlidXRlKCdkYXRhLWZsaWNraXR5LWxhenlsb2FkJyk7XG4gICAgdGhpcy5pbWcucmVtb3ZlQXR0cmlidXRlKCdkYXRhLWZsaWNraXR5LWxhenlsb2FkLXNyYycpO1xuICAgIHRoaXMuaW1nLnJlbW92ZUF0dHJpYnV0ZSgnZGF0YS1mbGlja2l0eS1sYXp5bG9hZC1zcmNzZXQnKTtcbiAgfTtcbiAgTGF6eUxvYWRlci5wcm90b3R5cGUub25sb2FkID0gZnVuY3Rpb24gKGV2ZW50KSB7XG4gICAgdGhpcy5jb21wbGV0ZShldmVudCwgJ2ZsaWNraXR5LWxhenlsb2FkZWQnKTtcbiAgfTtcbiAgTGF6eUxvYWRlci5wcm90b3R5cGUub25lcnJvciA9IGZ1bmN0aW9uIChldmVudCkge1xuICAgIHRoaXMuY29tcGxldGUoZXZlbnQsICdmbGlja2l0eS1sYXp5ZXJyb3InKTtcbiAgfTtcbiAgTGF6eUxvYWRlci5wcm90b3R5cGUuY29tcGxldGUgPSBmdW5jdGlvbiAoZXZlbnQsIGNsYXNzTmFtZSkge1xuICAgIC8vIHVuYmluZCBldmVudHNcbiAgICB0aGlzLmltZy5yZW1vdmVFdmVudExpc3RlbmVyKCdsb2FkJywgdGhpcyk7XG4gICAgdGhpcy5pbWcucmVtb3ZlRXZlbnRMaXN0ZW5lcignZXJyb3InLCB0aGlzKTtcbiAgICB2YXIgY2VsbCA9IHRoaXMuZmxpY2tpdHkuZ2V0UGFyZW50Q2VsbCh0aGlzLmltZyk7XG4gICAgdmFyIGNlbGxFbGVtID0gY2VsbCAmJiBjZWxsLmVsZW1lbnQ7XG4gICAgdGhpcy5mbGlja2l0eS5jZWxsU2l6ZUNoYW5nZShjZWxsRWxlbSk7XG4gICAgdGhpcy5pbWcuY2xhc3NMaXN0LmFkZChjbGFzc05hbWUpO1xuICAgIHRoaXMuZmxpY2tpdHkuZGlzcGF0Y2hFdmVudCgnbGF6eUxvYWQnLCBldmVudCwgY2VsbEVsZW0pO1xuICB9O1xuXG4gIC8vIC0tLS0tICAtLS0tLSAvL1xuXG4gIEZsaWNraXR5LkxhenlMb2FkZXIgPSBMYXp5TG9hZGVyO1xuICByZXR1cm4gRmxpY2tpdHk7XG59KTtcblxuLyohXG4gKiBGbGlja2l0eSB2Mi4zLjBcbiAqIFRvdWNoLCByZXNwb25zaXZlLCBmbGlja2FibGUgY2Fyb3VzZWxzXG4gKlxuICogTGljZW5zZWQgR1BMdjMgZm9yIG9wZW4gc291cmNlIHVzZVxuICogb3IgRmxpY2tpdHkgQ29tbWVyY2lhbCBMaWNlbnNlIGZvciBjb21tZXJjaWFsIHVzZVxuICpcbiAqIGh0dHBzOi8vZmxpY2tpdHkubWV0YWZpenp5LmNvXG4gKiBDb3B5cmlnaHQgMjAxNS0yMDIxIE1ldGFmaXp6eVxuICovXG5cbihmdW5jdGlvbiAod2luZG93LCBmYWN0b3J5KSB7XG4gIC8vIHVuaXZlcnNhbCBtb2R1bGUgZGVmaW5pdGlvblxuICBpZiAodHlwZW9mIGRlZmluZSA9PSAnZnVuY3Rpb24nICYmIGRlZmluZS5hbWQpIHtcbiAgICAvLyBBTURcbiAgICBkZWZpbmUoJ2ZsaWNraXR5L2pzL2luZGV4JywgWycuL2ZsaWNraXR5JywgJy4vZHJhZycsICcuL3ByZXYtbmV4dC1idXR0b24nLCAnLi9wYWdlLWRvdHMnLCAnLi9wbGF5ZXInLCAnLi9hZGQtcmVtb3ZlLWNlbGwnLCAnLi9sYXp5bG9hZCddLCBmYWN0b3J5KTtcbiAgfSBlbHNlIGlmICgodHlwZW9mIG1vZHVsZSA9PT0gXCJ1bmRlZmluZWRcIiA/IFwidW5kZWZpbmVkXCIgOiBfdHlwZW9mKG1vZHVsZSkpID09ICdvYmplY3QnICYmIG1vZHVsZS5leHBvcnRzKSB7XG4gICAgLy8gQ29tbW9uSlNcbiAgICBtb2R1bGUuZXhwb3J0cyA9IGZhY3RvcnkocmVxdWlyZSgnLi9mbGlja2l0eScpLCByZXF1aXJlKCcuL2RyYWcnKSwgcmVxdWlyZSgnLi9wcmV2LW5leHQtYnV0dG9uJyksIHJlcXVpcmUoJy4vcGFnZS1kb3RzJyksIHJlcXVpcmUoJy4vcGxheWVyJyksIHJlcXVpcmUoJy4vYWRkLXJlbW92ZS1jZWxsJyksIHJlcXVpcmUoJy4vbGF6eWxvYWQnKSk7XG4gIH1cbn0pKHdpbmRvdywgZnVuY3Rpb24gZmFjdG9yeShGbGlja2l0eSkge1xuICByZXR1cm4gRmxpY2tpdHk7XG59KTtcblxuLyohXG4gKiBGbGlja2l0eSBhc05hdkZvciB2Mi4wLjJcbiAqIGVuYWJsZSBhc05hdkZvciBmb3IgRmxpY2tpdHlcbiAqL1xuXG4vKmpzaGludCBicm93c2VyOiB0cnVlLCB1bmRlZjogdHJ1ZSwgdW51c2VkOiB0cnVlLCBzdHJpY3Q6IHRydWUqL1xuXG4oZnVuY3Rpb24gKHdpbmRvdywgZmFjdG9yeSkge1xuICAvLyB1bml2ZXJzYWwgbW9kdWxlIGRlZmluaXRpb25cbiAgLypqc2hpbnQgc3RyaWN0OiBmYWxzZSAqLyAvKmdsb2JhbHMgZGVmaW5lLCBtb2R1bGUsIHJlcXVpcmUgKi9cbiAgaWYgKHR5cGVvZiBkZWZpbmUgPT0gJ2Z1bmN0aW9uJyAmJiBkZWZpbmUuYW1kKSB7XG4gICAgLy8gQU1EXG4gICAgZGVmaW5lKCdmbGlja2l0eS1hcy1uYXYtZm9yL2FzLW5hdi1mb3InLCBbJ2ZsaWNraXR5L2pzL2luZGV4JywgJ2Zpenp5LXVpLXV0aWxzL3V0aWxzJ10sIGZhY3RvcnkpO1xuICB9IGVsc2UgaWYgKCh0eXBlb2YgbW9kdWxlID09PSBcInVuZGVmaW5lZFwiID8gXCJ1bmRlZmluZWRcIiA6IF90eXBlb2YobW9kdWxlKSkgPT0gJ29iamVjdCcgJiYgbW9kdWxlLmV4cG9ydHMpIHtcbiAgICAvLyBDb21tb25KU1xuICAgIG1vZHVsZS5leHBvcnRzID0gZmFjdG9yeShyZXF1aXJlKCdmbGlja2l0eScpLCByZXF1aXJlKCdmaXp6eS11aS11dGlscycpKTtcbiAgfSBlbHNlIHtcbiAgICAvLyBicm93c2VyIGdsb2JhbFxuICAgIHdpbmRvdy5GbGlja2l0eSA9IGZhY3Rvcnkod2luZG93LkZsaWNraXR5LCB3aW5kb3cuZml6enlVSVV0aWxzKTtcbiAgfVxufSkod2luZG93LCBmdW5jdGlvbiBmYWN0b3J5KEZsaWNraXR5LCB1dGlscykge1xuICAvLyAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLSBhc05hdkZvciBwcm90b3R5cGUgLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0gLy9cblxuICAvLyBGbGlja2l0eS5kZWZhdWx0cy5hc05hdkZvciA9IG51bGw7XG5cbiAgRmxpY2tpdHkuY3JlYXRlTWV0aG9kcy5wdXNoKCdfY3JlYXRlQXNOYXZGb3InKTtcbiAgdmFyIHByb3RvID0gRmxpY2tpdHkucHJvdG90eXBlO1xuICBwcm90by5fY3JlYXRlQXNOYXZGb3IgPSBmdW5jdGlvbiAoKSB7XG4gICAgdGhpcy5vbignYWN0aXZhdGUnLCB0aGlzLmFjdGl2YXRlQXNOYXZGb3IpO1xuICAgIHRoaXMub24oJ2RlYWN0aXZhdGUnLCB0aGlzLmRlYWN0aXZhdGVBc05hdkZvcik7XG4gICAgdGhpcy5vbignZGVzdHJveScsIHRoaXMuZGVzdHJveUFzTmF2Rm9yKTtcbiAgICB2YXIgYXNOYXZGb3JPcHRpb24gPSB0aGlzLm9wdGlvbnMuYXNOYXZGb3I7XG4gICAgaWYgKCFhc05hdkZvck9wdGlvbikge1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICAvLyBIQUNLIGRvIGFzeW5jLCBnaXZlIHRpbWUgZm9yIG90aGVyIGZsaWNraXR5IHRvIGJlIGluaXRhbGl6ZWRcbiAgICB2YXIgX3RoaXMgPSB0aGlzO1xuICAgIHNldFRpbWVvdXQoZnVuY3Rpb24gaW5pdE5hdkNvbXBhbmlvbigpIHtcbiAgICAgIF90aGlzLnNldE5hdkNvbXBhbmlvbihhc05hdkZvck9wdGlvbik7XG4gICAgfSk7XG4gIH07XG4gIHByb3RvLnNldE5hdkNvbXBhbmlvbiA9IGZ1bmN0aW9uIChlbGVtKSB7XG4gICAgZWxlbSA9IHV0aWxzLmdldFF1ZXJ5RWxlbWVudChlbGVtKTtcbiAgICB2YXIgY29tcGFuaW9uID0gRmxpY2tpdHkuZGF0YShlbGVtKTtcbiAgICAvLyBzdG9wIGlmIG5vIGNvbXBhbmlvbiBvciBjb21wYW5pb24gaXMgc2VsZlxuICAgIGlmICghY29tcGFuaW9uIHx8IGNvbXBhbmlvbiA9PSB0aGlzKSB7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHRoaXMubmF2Q29tcGFuaW9uID0gY29tcGFuaW9uO1xuICAgIC8vIGNvbXBhbmlvbiBzZWxlY3RcbiAgICB2YXIgX3RoaXMgPSB0aGlzO1xuICAgIHRoaXMub25OYXZDb21wYW5pb25TZWxlY3QgPSBmdW5jdGlvbiAoKSB7XG4gICAgICBfdGhpcy5uYXZDb21wYW5pb25TZWxlY3QoKTtcbiAgICB9O1xuICAgIGNvbXBhbmlvbi5vbignc2VsZWN0JywgdGhpcy5vbk5hdkNvbXBhbmlvblNlbGVjdCk7XG4gICAgLy8gY2xpY2tcbiAgICB0aGlzLm9uKCdzdGF0aWNDbGljaycsIHRoaXMub25OYXZTdGF0aWNDbGljayk7XG4gICAgdGhpcy5uYXZDb21wYW5pb25TZWxlY3QodHJ1ZSk7XG4gIH07XG4gIHByb3RvLm5hdkNvbXBhbmlvblNlbGVjdCA9IGZ1bmN0aW9uIChpc0luc3RhbnQpIHtcbiAgICAvLyB3YWl0IGZvciBjb21wYW5pb24gJiBzZWxlY3RlZENlbGxzIGZpcnN0LiAjOFxuICAgIHZhciBjb21wYW5pb25DZWxscyA9IHRoaXMubmF2Q29tcGFuaW9uICYmIHRoaXMubmF2Q29tcGFuaW9uLnNlbGVjdGVkQ2VsbHM7XG4gICAgaWYgKCFjb21wYW5pb25DZWxscykge1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICAvLyBzZWxlY3Qgc2xpZGUgdGhhdCBtYXRjaGVzIGZpcnN0IGNlbGwgb2Ygc2xpZGVcbiAgICB2YXIgc2VsZWN0ZWRDZWxsID0gY29tcGFuaW9uQ2VsbHNbMF07XG4gICAgdmFyIGZpcnN0SW5kZXggPSB0aGlzLm5hdkNvbXBhbmlvbi5jZWxscy5pbmRleE9mKHNlbGVjdGVkQ2VsbCk7XG4gICAgdmFyIGxhc3RJbmRleCA9IGZpcnN0SW5kZXggKyBjb21wYW5pb25DZWxscy5sZW5ndGggLSAxO1xuICAgIHZhciBzZWxlY3RJbmRleCA9IE1hdGguZmxvb3IobGVycChmaXJzdEluZGV4LCBsYXN0SW5kZXgsIHRoaXMubmF2Q29tcGFuaW9uLmNlbGxBbGlnbikpO1xuICAgIHRoaXMuc2VsZWN0Q2VsbChzZWxlY3RJbmRleCwgZmFsc2UsIGlzSW5zdGFudCk7XG4gICAgLy8gc2V0IG5hdiBzZWxlY3RlZCBjbGFzc1xuICAgIHRoaXMucmVtb3ZlTmF2U2VsZWN0ZWRFbGVtZW50cygpO1xuICAgIC8vIHN0b3AgaWYgY29tcGFuaW9uIGhhcyBtb3JlIGNlbGxzIHRoYW4gdGhpcyBvbmVcbiAgICBpZiAoc2VsZWN0SW5kZXggPj0gdGhpcy5jZWxscy5sZW5ndGgpIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgdmFyIHNlbGVjdGVkQ2VsbHMgPSB0aGlzLmNlbGxzLnNsaWNlKGZpcnN0SW5kZXgsIGxhc3RJbmRleCArIDEpO1xuICAgIHRoaXMubmF2U2VsZWN0ZWRFbGVtZW50cyA9IHNlbGVjdGVkQ2VsbHMubWFwKGZ1bmN0aW9uIChjZWxsKSB7XG4gICAgICByZXR1cm4gY2VsbC5lbGVtZW50O1xuICAgIH0pO1xuICAgIHRoaXMuY2hhbmdlTmF2U2VsZWN0ZWRDbGFzcygnYWRkJyk7XG4gIH07XG4gIGZ1bmN0aW9uIGxlcnAoYSwgYiwgdCkge1xuICAgIHJldHVybiAoYiAtIGEpICogdCArIGE7XG4gIH1cbiAgcHJvdG8uY2hhbmdlTmF2U2VsZWN0ZWRDbGFzcyA9IGZ1bmN0aW9uIChtZXRob2QpIHtcbiAgICB0aGlzLm5hdlNlbGVjdGVkRWxlbWVudHMuZm9yRWFjaChmdW5jdGlvbiAobmF2RWxlbSkge1xuICAgICAgbmF2RWxlbS5jbGFzc0xpc3RbbWV0aG9kXSgnaXMtbmF2LXNlbGVjdGVkJyk7XG4gICAgfSk7XG4gIH07XG4gIHByb3RvLmFjdGl2YXRlQXNOYXZGb3IgPSBmdW5jdGlvbiAoKSB7XG4gICAgdGhpcy5uYXZDb21wYW5pb25TZWxlY3QodHJ1ZSk7XG4gIH07XG4gIHByb3RvLnJlbW92ZU5hdlNlbGVjdGVkRWxlbWVudHMgPSBmdW5jdGlvbiAoKSB7XG4gICAgaWYgKCF0aGlzLm5hdlNlbGVjdGVkRWxlbWVudHMpIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgdGhpcy5jaGFuZ2VOYXZTZWxlY3RlZENsYXNzKCdyZW1vdmUnKTtcbiAgICBkZWxldGUgdGhpcy5uYXZTZWxlY3RlZEVsZW1lbnRzO1xuICB9O1xuICBwcm90by5vbk5hdlN0YXRpY0NsaWNrID0gZnVuY3Rpb24gKGV2ZW50LCBwb2ludGVyLCBjZWxsRWxlbWVudCwgY2VsbEluZGV4KSB7XG4gICAgaWYgKHR5cGVvZiBjZWxsSW5kZXggPT0gJ251bWJlcicpIHtcbiAgICAgIHRoaXMubmF2Q29tcGFuaW9uLnNlbGVjdENlbGwoY2VsbEluZGV4KTtcbiAgICB9XG4gIH07XG4gIHByb3RvLmRlYWN0aXZhdGVBc05hdkZvciA9IGZ1bmN0aW9uICgpIHtcbiAgICB0aGlzLnJlbW92ZU5hdlNlbGVjdGVkRWxlbWVudHMoKTtcbiAgfTtcbiAgcHJvdG8uZGVzdHJveUFzTmF2Rm9yID0gZnVuY3Rpb24gKCkge1xuICAgIGlmICghdGhpcy5uYXZDb21wYW5pb24pIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgdGhpcy5uYXZDb21wYW5pb24ub2ZmKCdzZWxlY3QnLCB0aGlzLm9uTmF2Q29tcGFuaW9uU2VsZWN0KTtcbiAgICB0aGlzLm9mZignc3RhdGljQ2xpY2snLCB0aGlzLm9uTmF2U3RhdGljQ2xpY2spO1xuICAgIGRlbGV0ZSB0aGlzLm5hdkNvbXBhbmlvbjtcbiAgfTtcblxuICAvLyAtLS0tLSAgLS0tLS0gLy9cblxuICByZXR1cm4gRmxpY2tpdHk7XG59KTtcblxuLyohXG4gKiBpbWFnZXNMb2FkZWQgdjQuMS40XG4gKiBKYXZhU2NyaXB0IGlzIGFsbCBsaWtlIFwiWW91IGltYWdlcyBhcmUgZG9uZSB5ZXQgb3Igd2hhdD9cIlxuICogTUlUIExpY2Vuc2VcbiAqL1xuXG4oZnVuY3Rpb24gKHdpbmRvdywgZmFjdG9yeSkge1xuICAndXNlIHN0cmljdCc7XG5cbiAgLy8gdW5pdmVyc2FsIG1vZHVsZSBkZWZpbml0aW9uXG5cbiAgLypnbG9iYWwgZGVmaW5lOiBmYWxzZSwgbW9kdWxlOiBmYWxzZSwgcmVxdWlyZTogZmFsc2UgKi9cbiAgaWYgKHR5cGVvZiBkZWZpbmUgPT0gJ2Z1bmN0aW9uJyAmJiBkZWZpbmUuYW1kKSB7XG4gICAgLy8gQU1EXG4gICAgZGVmaW5lKCdpbWFnZXNsb2FkZWQvaW1hZ2VzbG9hZGVkJywgWydldi1lbWl0dGVyL2V2LWVtaXR0ZXInXSwgZnVuY3Rpb24gKEV2RW1pdHRlcikge1xuICAgICAgcmV0dXJuIGZhY3Rvcnkod2luZG93LCBFdkVtaXR0ZXIpO1xuICAgIH0pO1xuICB9IGVsc2UgaWYgKCh0eXBlb2YgbW9kdWxlID09PSBcInVuZGVmaW5lZFwiID8gXCJ1bmRlZmluZWRcIiA6IF90eXBlb2YobW9kdWxlKSkgPT0gJ29iamVjdCcgJiYgbW9kdWxlLmV4cG9ydHMpIHtcbiAgICAvLyBDb21tb25KU1xuICAgIG1vZHVsZS5leHBvcnRzID0gZmFjdG9yeSh3aW5kb3csIHJlcXVpcmUoJ2V2LWVtaXR0ZXInKSk7XG4gIH0gZWxzZSB7XG4gICAgLy8gYnJvd3NlciBnbG9iYWxcbiAgICB3aW5kb3cuaW1hZ2VzTG9hZGVkID0gZmFjdG9yeSh3aW5kb3csIHdpbmRvdy5FdkVtaXR0ZXIpO1xuICB9XG59KSh0eXBlb2Ygd2luZG93ICE9PSAndW5kZWZpbmVkJyA/IHdpbmRvdyA6IHZvaWQgMCxcbi8vIC0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tICBmYWN0b3J5IC0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tIC8vXG5cbmZ1bmN0aW9uIGZhY3Rvcnkod2luZG93LCBFdkVtaXR0ZXIpIHtcbiAgdmFyICQgPSB3aW5kb3cualF1ZXJ5O1xuICB2YXIgY29uc29sZSA9IHdpbmRvdy5jb25zb2xlO1xuXG4gIC8vIC0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tIGhlbHBlcnMgLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0gLy9cblxuICAvLyBleHRlbmQgb2JqZWN0c1xuICBmdW5jdGlvbiBleHRlbmQoYSwgYikge1xuICAgIGZvciAodmFyIHByb3AgaW4gYikge1xuICAgICAgYVtwcm9wXSA9IGJbcHJvcF07XG4gICAgfVxuICAgIHJldHVybiBhO1xuICB9XG4gIHZhciBhcnJheVNsaWNlID0gQXJyYXkucHJvdG90eXBlLnNsaWNlO1xuXG4gIC8vIHR1cm4gZWxlbWVudCBvciBub2RlTGlzdCBpbnRvIGFuIGFycmF5XG4gIGZ1bmN0aW9uIG1ha2VBcnJheShvYmopIHtcbiAgICBpZiAoQXJyYXkuaXNBcnJheShvYmopKSB7XG4gICAgICAvLyB1c2Ugb2JqZWN0IGlmIGFscmVhZHkgYW4gYXJyYXlcbiAgICAgIHJldHVybiBvYmo7XG4gICAgfVxuICAgIHZhciBpc0FycmF5TGlrZSA9IF90eXBlb2Yob2JqKSA9PSAnb2JqZWN0JyAmJiB0eXBlb2Ygb2JqLmxlbmd0aCA9PSAnbnVtYmVyJztcbiAgICBpZiAoaXNBcnJheUxpa2UpIHtcbiAgICAgIC8vIGNvbnZlcnQgbm9kZUxpc3QgdG8gYXJyYXlcbiAgICAgIHJldHVybiBhcnJheVNsaWNlLmNhbGwob2JqKTtcbiAgICB9XG5cbiAgICAvLyBhcnJheSBvZiBzaW5nbGUgaW5kZXhcbiAgICByZXR1cm4gW29ial07XG4gIH1cblxuICAvLyAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLSBpbWFnZXNMb2FkZWQgLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0gLy9cblxuICAvKipcbiAgICogQHBhcmFtIHtBcnJheSwgRWxlbWVudCwgTm9kZUxpc3QsIFN0cmluZ30gZWxlbVxuICAgKiBAcGFyYW0ge09iamVjdCBvciBGdW5jdGlvbn0gb3B0aW9ucyAtIGlmIGZ1bmN0aW9uLCB1c2UgYXMgY2FsbGJhY2tcbiAgICogQHBhcmFtIHtGdW5jdGlvbn0gb25BbHdheXMgLSBjYWxsYmFjayBmdW5jdGlvblxuICAgKi9cbiAgZnVuY3Rpb24gSW1hZ2VzTG9hZGVkKGVsZW0sIG9wdGlvbnMsIG9uQWx3YXlzKSB7XG4gICAgLy8gY29lcmNlIEltYWdlc0xvYWRlZCgpIHdpdGhvdXQgbmV3LCB0byBiZSBuZXcgSW1hZ2VzTG9hZGVkKClcbiAgICBpZiAoISh0aGlzIGluc3RhbmNlb2YgSW1hZ2VzTG9hZGVkKSkge1xuICAgICAgcmV0dXJuIG5ldyBJbWFnZXNMb2FkZWQoZWxlbSwgb3B0aW9ucywgb25BbHdheXMpO1xuICAgIH1cbiAgICAvLyB1c2UgZWxlbSBhcyBzZWxlY3RvciBzdHJpbmdcbiAgICB2YXIgcXVlcnlFbGVtID0gZWxlbTtcbiAgICBpZiAodHlwZW9mIGVsZW0gPT0gJ3N0cmluZycpIHtcbiAgICAgIHF1ZXJ5RWxlbSA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoZWxlbSk7XG4gICAgfVxuICAgIC8vIGJhaWwgaWYgYmFkIGVsZW1lbnRcbiAgICBpZiAoIXF1ZXJ5RWxlbSkge1xuICAgICAgY29uc29sZS5lcnJvcignQmFkIGVsZW1lbnQgZm9yIGltYWdlc0xvYWRlZCAnICsgKHF1ZXJ5RWxlbSB8fCBlbGVtKSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHRoaXMuZWxlbWVudHMgPSBtYWtlQXJyYXkocXVlcnlFbGVtKTtcbiAgICB0aGlzLm9wdGlvbnMgPSBleHRlbmQoe30sIHRoaXMub3B0aW9ucyk7XG4gICAgLy8gc2hpZnQgYXJndW1lbnRzIGlmIG5vIG9wdGlvbnMgc2V0XG4gICAgaWYgKHR5cGVvZiBvcHRpb25zID09ICdmdW5jdGlvbicpIHtcbiAgICAgIG9uQWx3YXlzID0gb3B0aW9ucztcbiAgICB9IGVsc2Uge1xuICAgICAgZXh0ZW5kKHRoaXMub3B0aW9ucywgb3B0aW9ucyk7XG4gICAgfVxuICAgIGlmIChvbkFsd2F5cykge1xuICAgICAgdGhpcy5vbignYWx3YXlzJywgb25BbHdheXMpO1xuICAgIH1cbiAgICB0aGlzLmdldEltYWdlcygpO1xuICAgIGlmICgkKSB7XG4gICAgICAvLyBhZGQgalF1ZXJ5IERlZmVycmVkIG9iamVjdFxuICAgICAgdGhpcy5qcURlZmVycmVkID0gbmV3ICQuRGVmZXJyZWQoKTtcbiAgICB9XG5cbiAgICAvLyBIQUNLIGNoZWNrIGFzeW5jIHRvIGFsbG93IHRpbWUgdG8gYmluZCBsaXN0ZW5lcnNcbiAgICBzZXRUaW1lb3V0KHRoaXMuY2hlY2suYmluZCh0aGlzKSk7XG4gIH1cbiAgSW1hZ2VzTG9hZGVkLnByb3RvdHlwZSA9IE9iamVjdC5jcmVhdGUoRXZFbWl0dGVyLnByb3RvdHlwZSk7XG4gIEltYWdlc0xvYWRlZC5wcm90b3R5cGUub3B0aW9ucyA9IHt9O1xuICBJbWFnZXNMb2FkZWQucHJvdG90eXBlLmdldEltYWdlcyA9IGZ1bmN0aW9uICgpIHtcbiAgICB0aGlzLmltYWdlcyA9IFtdO1xuXG4gICAgLy8gZmlsdGVyICYgZmluZCBpdGVtcyBpZiB3ZSBoYXZlIGFuIGl0ZW0gc2VsZWN0b3JcbiAgICB0aGlzLmVsZW1lbnRzLmZvckVhY2godGhpcy5hZGRFbGVtZW50SW1hZ2VzLCB0aGlzKTtcbiAgfTtcblxuICAvKipcbiAgICogQHBhcmFtIHtOb2RlfSBlbGVtZW50XG4gICAqL1xuICBJbWFnZXNMb2FkZWQucHJvdG90eXBlLmFkZEVsZW1lbnRJbWFnZXMgPSBmdW5jdGlvbiAoZWxlbSkge1xuICAgIC8vIGZpbHRlciBzaWJsaW5nc1xuICAgIGlmIChlbGVtLm5vZGVOYW1lID09ICdJTUcnKSB7XG4gICAgICB0aGlzLmFkZEltYWdlKGVsZW0pO1xuICAgIH1cbiAgICAvLyBnZXQgYmFja2dyb3VuZCBpbWFnZSBvbiBlbGVtZW50XG4gICAgaWYgKHRoaXMub3B0aW9ucy5iYWNrZ3JvdW5kID09PSB0cnVlKSB7XG4gICAgICB0aGlzLmFkZEVsZW1lbnRCYWNrZ3JvdW5kSW1hZ2VzKGVsZW0pO1xuICAgIH1cblxuICAgIC8vIGZpbmQgY2hpbGRyZW5cbiAgICAvLyBubyBub24tZWxlbWVudCBub2RlcywgIzE0M1xuICAgIHZhciBub2RlVHlwZSA9IGVsZW0ubm9kZVR5cGU7XG4gICAgaWYgKCFub2RlVHlwZSB8fCAhZWxlbWVudE5vZGVUeXBlc1tub2RlVHlwZV0pIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgdmFyIGNoaWxkSW1ncyA9IGVsZW0ucXVlcnlTZWxlY3RvckFsbCgnaW1nJyk7XG4gICAgLy8gY29uY2F0IGNoaWxkRWxlbXMgdG8gZmlsdGVyRm91bmQgYXJyYXlcbiAgICBmb3IgKHZhciBpID0gMDsgaSA8IGNoaWxkSW1ncy5sZW5ndGg7IGkrKykge1xuICAgICAgdmFyIGltZyA9IGNoaWxkSW1nc1tpXTtcbiAgICAgIHRoaXMuYWRkSW1hZ2UoaW1nKTtcbiAgICB9XG5cbiAgICAvLyBnZXQgY2hpbGQgYmFja2dyb3VuZCBpbWFnZXNcbiAgICBpZiAodHlwZW9mIHRoaXMub3B0aW9ucy5iYWNrZ3JvdW5kID09ICdzdHJpbmcnKSB7XG4gICAgICB2YXIgY2hpbGRyZW4gPSBlbGVtLnF1ZXJ5U2VsZWN0b3JBbGwodGhpcy5vcHRpb25zLmJhY2tncm91bmQpO1xuICAgICAgZm9yIChpID0gMDsgaSA8IGNoaWxkcmVuLmxlbmd0aDsgaSsrKSB7XG4gICAgICAgIHZhciBjaGlsZCA9IGNoaWxkcmVuW2ldO1xuICAgICAgICB0aGlzLmFkZEVsZW1lbnRCYWNrZ3JvdW5kSW1hZ2VzKGNoaWxkKTtcbiAgICAgIH1cbiAgICB9XG4gIH07XG4gIHZhciBlbGVtZW50Tm9kZVR5cGVzID0ge1xuICAgIDE6IHRydWUsXG4gICAgOTogdHJ1ZSxcbiAgICAxMTogdHJ1ZVxuICB9O1xuICBJbWFnZXNMb2FkZWQucHJvdG90eXBlLmFkZEVsZW1lbnRCYWNrZ3JvdW5kSW1hZ2VzID0gZnVuY3Rpb24gKGVsZW0pIHtcbiAgICB2YXIgc3R5bGUgPSBnZXRDb21wdXRlZFN0eWxlKGVsZW0pO1xuICAgIGlmICghc3R5bGUpIHtcbiAgICAgIC8vIEZpcmVmb3ggcmV0dXJucyBudWxsIGlmIGluIGEgaGlkZGVuIGlmcmFtZSBodHRwczovL2J1Z3ppbC5sYS81NDgzOTdcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgLy8gZ2V0IHVybCBpbnNpZGUgdXJsKFwiLi4uXCIpXG4gICAgdmFyIHJlVVJMID0gL3VybFxcKChbJ1wiXSk/KC4qPylcXDFcXCkvZ2k7XG4gICAgdmFyIG1hdGNoZXMgPSByZVVSTC5leGVjKHN0eWxlLmJhY2tncm91bmRJbWFnZSk7XG4gICAgd2hpbGUgKG1hdGNoZXMgIT09IG51bGwpIHtcbiAgICAgIHZhciB1cmwgPSBtYXRjaGVzICYmIG1hdGNoZXNbMl07XG4gICAgICBpZiAodXJsKSB7XG4gICAgICAgIHRoaXMuYWRkQmFja2dyb3VuZCh1cmwsIGVsZW0pO1xuICAgICAgfVxuICAgICAgbWF0Y2hlcyA9IHJlVVJMLmV4ZWMoc3R5bGUuYmFja2dyb3VuZEltYWdlKTtcbiAgICB9XG4gIH07XG5cbiAgLyoqXG4gICAqIEBwYXJhbSB7SW1hZ2V9IGltZ1xuICAgKi9cbiAgSW1hZ2VzTG9hZGVkLnByb3RvdHlwZS5hZGRJbWFnZSA9IGZ1bmN0aW9uIChpbWcpIHtcbiAgICB2YXIgbG9hZGluZ0ltYWdlID0gbmV3IExvYWRpbmdJbWFnZShpbWcpO1xuICAgIHRoaXMuaW1hZ2VzLnB1c2gobG9hZGluZ0ltYWdlKTtcbiAgfTtcbiAgSW1hZ2VzTG9hZGVkLnByb3RvdHlwZS5hZGRCYWNrZ3JvdW5kID0gZnVuY3Rpb24gKHVybCwgZWxlbSkge1xuICAgIHZhciBiYWNrZ3JvdW5kID0gbmV3IEJhY2tncm91bmQodXJsLCBlbGVtKTtcbiAgICB0aGlzLmltYWdlcy5wdXNoKGJhY2tncm91bmQpO1xuICB9O1xuICBJbWFnZXNMb2FkZWQucHJvdG90eXBlLmNoZWNrID0gZnVuY3Rpb24gKCkge1xuICAgIHZhciBfdGhpcyA9IHRoaXM7XG4gICAgdGhpcy5wcm9ncmVzc2VkQ291bnQgPSAwO1xuICAgIHRoaXMuaGFzQW55QnJva2VuID0gZmFsc2U7XG4gICAgLy8gY29tcGxldGUgaWYgbm8gaW1hZ2VzXG4gICAgaWYgKCF0aGlzLmltYWdlcy5sZW5ndGgpIHtcbiAgICAgIHRoaXMuY29tcGxldGUoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgZnVuY3Rpb24gb25Qcm9ncmVzcyhpbWFnZSwgZWxlbSwgbWVzc2FnZSkge1xuICAgICAgLy8gSEFDSyAtIENocm9tZSB0cmlnZ2VycyBldmVudCBiZWZvcmUgb2JqZWN0IHByb3BlcnRpZXMgaGF2ZSBjaGFuZ2VkLiAjODNcbiAgICAgIHNldFRpbWVvdXQoZnVuY3Rpb24gKCkge1xuICAgICAgICBfdGhpcy5wcm9ncmVzcyhpbWFnZSwgZWxlbSwgbWVzc2FnZSk7XG4gICAgICB9KTtcbiAgICB9XG4gICAgdGhpcy5pbWFnZXMuZm9yRWFjaChmdW5jdGlvbiAobG9hZGluZ0ltYWdlKSB7XG4gICAgICBsb2FkaW5nSW1hZ2Uub25jZSgncHJvZ3Jlc3MnLCBvblByb2dyZXNzKTtcbiAgICAgIGxvYWRpbmdJbWFnZS5jaGVjaygpO1xuICAgIH0pO1xuICB9O1xuICBJbWFnZXNMb2FkZWQucHJvdG90eXBlLnByb2dyZXNzID0gZnVuY3Rpb24gKGltYWdlLCBlbGVtLCBtZXNzYWdlKSB7XG4gICAgdGhpcy5wcm9ncmVzc2VkQ291bnQrKztcbiAgICB0aGlzLmhhc0FueUJyb2tlbiA9IHRoaXMuaGFzQW55QnJva2VuIHx8ICFpbWFnZS5pc0xvYWRlZDtcbiAgICAvLyBwcm9ncmVzcyBldmVudFxuICAgIHRoaXMuZW1pdEV2ZW50KCdwcm9ncmVzcycsIFt0aGlzLCBpbWFnZSwgZWxlbV0pO1xuICAgIGlmICh0aGlzLmpxRGVmZXJyZWQgJiYgdGhpcy5qcURlZmVycmVkLm5vdGlmeSkge1xuICAgICAgdGhpcy5qcURlZmVycmVkLm5vdGlmeSh0aGlzLCBpbWFnZSk7XG4gICAgfVxuICAgIC8vIGNoZWNrIGlmIGNvbXBsZXRlZFxuICAgIGlmICh0aGlzLnByb2dyZXNzZWRDb3VudCA9PSB0aGlzLmltYWdlcy5sZW5ndGgpIHtcbiAgICAgIHRoaXMuY29tcGxldGUoKTtcbiAgICB9XG4gICAgaWYgKHRoaXMub3B0aW9ucy5kZWJ1ZyAmJiBjb25zb2xlKSB7XG4gICAgICBjb25zb2xlLmxvZygncHJvZ3Jlc3M6ICcgKyBtZXNzYWdlLCBpbWFnZSwgZWxlbSk7XG4gICAgfVxuICB9O1xuICBJbWFnZXNMb2FkZWQucHJvdG90eXBlLmNvbXBsZXRlID0gZnVuY3Rpb24gKCkge1xuICAgIHZhciBldmVudE5hbWUgPSB0aGlzLmhhc0FueUJyb2tlbiA/ICdmYWlsJyA6ICdkb25lJztcbiAgICB0aGlzLmlzQ29tcGxldGUgPSB0cnVlO1xuICAgIHRoaXMuZW1pdEV2ZW50KGV2ZW50TmFtZSwgW3RoaXNdKTtcbiAgICB0aGlzLmVtaXRFdmVudCgnYWx3YXlzJywgW3RoaXNdKTtcbiAgICBpZiAodGhpcy5qcURlZmVycmVkKSB7XG4gICAgICB2YXIganFNZXRob2QgPSB0aGlzLmhhc0FueUJyb2tlbiA/ICdyZWplY3QnIDogJ3Jlc29sdmUnO1xuICAgICAgdGhpcy5qcURlZmVycmVkW2pxTWV0aG9kXSh0aGlzKTtcbiAgICB9XG4gIH07XG5cbiAgLy8gLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0gIC0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tIC8vXG5cbiAgZnVuY3Rpb24gTG9hZGluZ0ltYWdlKGltZykge1xuICAgIHRoaXMuaW1nID0gaW1nO1xuICB9XG4gIExvYWRpbmdJbWFnZS5wcm90b3R5cGUgPSBPYmplY3QuY3JlYXRlKEV2RW1pdHRlci5wcm90b3R5cGUpO1xuICBMb2FkaW5nSW1hZ2UucHJvdG90eXBlLmNoZWNrID0gZnVuY3Rpb24gKCkge1xuICAgIC8vIElmIGNvbXBsZXRlIGlzIHRydWUgYW5kIGJyb3dzZXIgc3VwcG9ydHMgbmF0dXJhbCBzaXplcyxcbiAgICAvLyB0cnkgdG8gY2hlY2sgZm9yIGltYWdlIHN0YXR1cyBtYW51YWxseS5cbiAgICB2YXIgaXNDb21wbGV0ZSA9IHRoaXMuZ2V0SXNJbWFnZUNvbXBsZXRlKCk7XG4gICAgaWYgKGlzQ29tcGxldGUpIHtcbiAgICAgIC8vIHJlcG9ydCBiYXNlZCBvbiBuYXR1cmFsV2lkdGhcbiAgICAgIHRoaXMuY29uZmlybSh0aGlzLmltZy5uYXR1cmFsV2lkdGggIT09IDAsICduYXR1cmFsV2lkdGgnKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICAvLyBJZiBub25lIG9mIHRoZSBjaGVja3MgYWJvdmUgbWF0Y2hlZCwgc2ltdWxhdGUgbG9hZGluZyBvbiBkZXRhY2hlZCBlbGVtZW50LlxuICAgIHRoaXMucHJveHlJbWFnZSA9IG5ldyBJbWFnZSgpO1xuICAgIHRoaXMucHJveHlJbWFnZS5hZGRFdmVudExpc3RlbmVyKCdsb2FkJywgdGhpcyk7XG4gICAgdGhpcy5wcm94eUltYWdlLmFkZEV2ZW50TGlzdGVuZXIoJ2Vycm9yJywgdGhpcyk7XG4gICAgLy8gYmluZCB0byBpbWFnZSBhcyB3ZWxsIGZvciBGaXJlZm94LiAjMTkxXG4gICAgdGhpcy5pbWcuYWRkRXZlbnRMaXN0ZW5lcignbG9hZCcsIHRoaXMpO1xuICAgIHRoaXMuaW1nLmFkZEV2ZW50TGlzdGVuZXIoJ2Vycm9yJywgdGhpcyk7XG4gICAgdGhpcy5wcm94eUltYWdlLnNyYyA9IHRoaXMuaW1nLnNyYztcbiAgfTtcbiAgTG9hZGluZ0ltYWdlLnByb3RvdHlwZS5nZXRJc0ltYWdlQ29tcGxldGUgPSBmdW5jdGlvbiAoKSB7XG4gICAgLy8gY2hlY2sgZm9yIG5vbi16ZXJvLCBub24tdW5kZWZpbmVkIG5hdHVyYWxXaWR0aFxuICAgIC8vIGZpeGVzIFNhZmFyaStJbmZpbml0ZVNjcm9sbCtNYXNvbnJ5IGJ1ZyBpbmZpbml0ZS1zY3JvbGwjNjcxXG4gICAgcmV0dXJuIHRoaXMuaW1nLmNvbXBsZXRlICYmIHRoaXMuaW1nLm5hdHVyYWxXaWR0aDtcbiAgfTtcbiAgTG9hZGluZ0ltYWdlLnByb3RvdHlwZS5jb25maXJtID0gZnVuY3Rpb24gKGlzTG9hZGVkLCBtZXNzYWdlKSB7XG4gICAgdGhpcy5pc0xvYWRlZCA9IGlzTG9hZGVkO1xuICAgIHRoaXMuZW1pdEV2ZW50KCdwcm9ncmVzcycsIFt0aGlzLCB0aGlzLmltZywgbWVzc2FnZV0pO1xuICB9O1xuXG4gIC8vIC0tLS0tIGV2ZW50cyAtLS0tLSAvL1xuXG4gIC8vIHRyaWdnZXIgc3BlY2lmaWVkIGhhbmRsZXIgZm9yIGV2ZW50IHR5cGVcbiAgTG9hZGluZ0ltYWdlLnByb3RvdHlwZS5oYW5kbGVFdmVudCA9IGZ1bmN0aW9uIChldmVudCkge1xuICAgIHZhciBtZXRob2QgPSAnb24nICsgZXZlbnQudHlwZTtcbiAgICBpZiAodGhpc1ttZXRob2RdKSB7XG4gICAgICB0aGlzW21ldGhvZF0oZXZlbnQpO1xuICAgIH1cbiAgfTtcbiAgTG9hZGluZ0ltYWdlLnByb3RvdHlwZS5vbmxvYWQgPSBmdW5jdGlvbiAoKSB7XG4gICAgdGhpcy5jb25maXJtKHRydWUsICdvbmxvYWQnKTtcbiAgICB0aGlzLnVuYmluZEV2ZW50cygpO1xuICB9O1xuICBMb2FkaW5nSW1hZ2UucHJvdG90eXBlLm9uZXJyb3IgPSBmdW5jdGlvbiAoKSB7XG4gICAgdGhpcy5jb25maXJtKGZhbHNlLCAnb25lcnJvcicpO1xuICAgIHRoaXMudW5iaW5kRXZlbnRzKCk7XG4gIH07XG4gIExvYWRpbmdJbWFnZS5wcm90b3R5cGUudW5iaW5kRXZlbnRzID0gZnVuY3Rpb24gKCkge1xuICAgIHRoaXMucHJveHlJbWFnZS5yZW1vdmVFdmVudExpc3RlbmVyKCdsb2FkJywgdGhpcyk7XG4gICAgdGhpcy5wcm94eUltYWdlLnJlbW92ZUV2ZW50TGlzdGVuZXIoJ2Vycm9yJywgdGhpcyk7XG4gICAgdGhpcy5pbWcucmVtb3ZlRXZlbnRMaXN0ZW5lcignbG9hZCcsIHRoaXMpO1xuICAgIHRoaXMuaW1nLnJlbW92ZUV2ZW50TGlzdGVuZXIoJ2Vycm9yJywgdGhpcyk7XG4gIH07XG5cbiAgLy8gLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0gQmFja2dyb3VuZCAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLSAvL1xuXG4gIGZ1bmN0aW9uIEJhY2tncm91bmQodXJsLCBlbGVtZW50KSB7XG4gICAgdGhpcy51cmwgPSB1cmw7XG4gICAgdGhpcy5lbGVtZW50ID0gZWxlbWVudDtcbiAgICB0aGlzLmltZyA9IG5ldyBJbWFnZSgpO1xuICB9XG5cbiAgLy8gaW5oZXJpdCBMb2FkaW5nSW1hZ2UgcHJvdG90eXBlXG4gIEJhY2tncm91bmQucHJvdG90eXBlID0gT2JqZWN0LmNyZWF0ZShMb2FkaW5nSW1hZ2UucHJvdG90eXBlKTtcbiAgQmFja2dyb3VuZC5wcm90b3R5cGUuY2hlY2sgPSBmdW5jdGlvbiAoKSB7XG4gICAgdGhpcy5pbWcuYWRkRXZlbnRMaXN0ZW5lcignbG9hZCcsIHRoaXMpO1xuICAgIHRoaXMuaW1nLmFkZEV2ZW50TGlzdGVuZXIoJ2Vycm9yJywgdGhpcyk7XG4gICAgdGhpcy5pbWcuc3JjID0gdGhpcy51cmw7XG4gICAgLy8gY2hlY2sgaWYgaW1hZ2UgaXMgYWxyZWFkeSBjb21wbGV0ZVxuICAgIHZhciBpc0NvbXBsZXRlID0gdGhpcy5nZXRJc0ltYWdlQ29tcGxldGUoKTtcbiAgICBpZiAoaXNDb21wbGV0ZSkge1xuICAgICAgdGhpcy5jb25maXJtKHRoaXMuaW1nLm5hdHVyYWxXaWR0aCAhPT0gMCwgJ25hdHVyYWxXaWR0aCcpO1xuICAgICAgdGhpcy51bmJpbmRFdmVudHMoKTtcbiAgICB9XG4gIH07XG4gIEJhY2tncm91bmQucHJvdG90eXBlLnVuYmluZEV2ZW50cyA9IGZ1bmN0aW9uICgpIHtcbiAgICB0aGlzLmltZy5yZW1vdmVFdmVudExpc3RlbmVyKCdsb2FkJywgdGhpcyk7XG4gICAgdGhpcy5pbWcucmVtb3ZlRXZlbnRMaXN0ZW5lcignZXJyb3InLCB0aGlzKTtcbiAgfTtcbiAgQmFja2dyb3VuZC5wcm90b3R5cGUuY29uZmlybSA9IGZ1bmN0aW9uIChpc0xvYWRlZCwgbWVzc2FnZSkge1xuICAgIHRoaXMuaXNMb2FkZWQgPSBpc0xvYWRlZDtcbiAgICB0aGlzLmVtaXRFdmVudCgncHJvZ3Jlc3MnLCBbdGhpcywgdGhpcy5lbGVtZW50LCBtZXNzYWdlXSk7XG4gIH07XG5cbiAgLy8gLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0galF1ZXJ5IC0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tIC8vXG5cbiAgSW1hZ2VzTG9hZGVkLm1ha2VKUXVlcnlQbHVnaW4gPSBmdW5jdGlvbiAoalF1ZXJ5KSB7XG4gICAgalF1ZXJ5ID0galF1ZXJ5IHx8IHdpbmRvdy5qUXVlcnk7XG4gICAgaWYgKCFqUXVlcnkpIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgLy8gc2V0IGxvY2FsIHZhcmlhYmxlXG4gICAgJCA9IGpRdWVyeTtcbiAgICAvLyAkKCkuaW1hZ2VzTG9hZGVkKClcbiAgICAkLmZuLmltYWdlc0xvYWRlZCA9IGZ1bmN0aW9uIChvcHRpb25zLCBjYWxsYmFjaykge1xuICAgICAgdmFyIGluc3RhbmNlID0gbmV3IEltYWdlc0xvYWRlZCh0aGlzLCBvcHRpb25zLCBjYWxsYmFjayk7XG4gICAgICByZXR1cm4gaW5zdGFuY2UuanFEZWZlcnJlZC5wcm9taXNlKCQodGhpcykpO1xuICAgIH07XG4gIH07XG4gIC8vIHRyeSBtYWtpbmcgcGx1Z2luXG4gIEltYWdlc0xvYWRlZC5tYWtlSlF1ZXJ5UGx1Z2luKCk7XG5cbiAgLy8gLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0gIC0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tIC8vXG5cbiAgcmV0dXJuIEltYWdlc0xvYWRlZDtcbn0pO1xuXG4vKiFcbiAqIEZsaWNraXR5IGltYWdlc0xvYWRlZCB2Mi4wLjBcbiAqIGVuYWJsZXMgaW1hZ2VzTG9hZGVkIG9wdGlvbiBmb3IgRmxpY2tpdHlcbiAqL1xuXG4vKmpzaGludCBicm93c2VyOiB0cnVlLCBzdHJpY3Q6IHRydWUsIHVuZGVmOiB0cnVlLCB1bnVzZWQ6IHRydWUgKi9cblxuKGZ1bmN0aW9uICh3aW5kb3csIGZhY3RvcnkpIHtcbiAgLy8gdW5pdmVyc2FsIG1vZHVsZSBkZWZpbml0aW9uXG4gIC8qanNoaW50IHN0cmljdDogZmFsc2UgKi8gLypnbG9iYWxzIGRlZmluZSwgbW9kdWxlLCByZXF1aXJlICovXG4gIGlmICh0eXBlb2YgZGVmaW5lID09ICdmdW5jdGlvbicgJiYgZGVmaW5lLmFtZCkge1xuICAgIC8vIEFNRFxuICAgIGRlZmluZShbJ2ZsaWNraXR5L2pzL2luZGV4JywgJ2ltYWdlc2xvYWRlZC9pbWFnZXNsb2FkZWQnXSwgZnVuY3Rpb24gKEZsaWNraXR5LCBpbWFnZXNMb2FkZWQpIHtcbiAgICAgIHJldHVybiBmYWN0b3J5KHdpbmRvdywgRmxpY2tpdHksIGltYWdlc0xvYWRlZCk7XG4gICAgfSk7XG4gIH0gZWxzZSBpZiAoKHR5cGVvZiBtb2R1bGUgPT09IFwidW5kZWZpbmVkXCIgPyBcInVuZGVmaW5lZFwiIDogX3R5cGVvZihtb2R1bGUpKSA9PSAnb2JqZWN0JyAmJiBtb2R1bGUuZXhwb3J0cykge1xuICAgIC8vIENvbW1vbkpTXG4gICAgbW9kdWxlLmV4cG9ydHMgPSBmYWN0b3J5KHdpbmRvdywgcmVxdWlyZSgnZmxpY2tpdHknKSwgcmVxdWlyZSgnaW1hZ2VzbG9hZGVkJykpO1xuICB9IGVsc2Uge1xuICAgIC8vIGJyb3dzZXIgZ2xvYmFsXG4gICAgd2luZG93LkZsaWNraXR5ID0gZmFjdG9yeSh3aW5kb3csIHdpbmRvdy5GbGlja2l0eSwgd2luZG93LmltYWdlc0xvYWRlZCk7XG4gIH1cbn0pKHdpbmRvdywgZnVuY3Rpb24gZmFjdG9yeSh3aW5kb3csIEZsaWNraXR5LCBpbWFnZXNMb2FkZWQpIHtcbiAgJ3VzZSBzdHJpY3QnO1xuXG4gIEZsaWNraXR5LmNyZWF0ZU1ldGhvZHMucHVzaCgnX2NyZWF0ZUltYWdlc0xvYWRlZCcpO1xuICB2YXIgcHJvdG8gPSBGbGlja2l0eS5wcm90b3R5cGU7XG4gIHByb3RvLl9jcmVhdGVJbWFnZXNMb2FkZWQgPSBmdW5jdGlvbiAoKSB7XG4gICAgdGhpcy5vbignYWN0aXZhdGUnLCB0aGlzLmltYWdlc0xvYWRlZCk7XG4gIH07XG4gIHByb3RvLmltYWdlc0xvYWRlZCA9IGZ1bmN0aW9uICgpIHtcbiAgICBpZiAoIXRoaXMub3B0aW9ucy5pbWFnZXNMb2FkZWQpIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgdmFyIF90aGlzID0gdGhpcztcbiAgICBmdW5jdGlvbiBvbkltYWdlc0xvYWRlZFByb2dyZXNzKGluc3RhbmNlLCBpbWFnZSkge1xuICAgICAgdmFyIGNlbGwgPSBfdGhpcy5nZXRQYXJlbnRDZWxsKGltYWdlLmltZyk7XG4gICAgICBfdGhpcy5jZWxsU2l6ZUNoYW5nZShjZWxsICYmIGNlbGwuZWxlbWVudCk7XG4gICAgICBpZiAoIV90aGlzLm9wdGlvbnMuZnJlZVNjcm9sbCkge1xuICAgICAgICBfdGhpcy5wb3NpdGlvblNsaWRlckF0U2VsZWN0ZWQoKTtcbiAgICAgIH1cbiAgICB9XG4gICAgaW1hZ2VzTG9hZGVkKHRoaXMuc2xpZGVyKS5vbigncHJvZ3Jlc3MnLCBvbkltYWdlc0xvYWRlZFByb2dyZXNzKTtcbiAgfTtcbiAgcmV0dXJuIEZsaWNraXR5O1xufSk7IiwiIWZ1bmN0aW9uIChyb290LCBuYW1lLCBtYWtlKSB7XG4gIGlmICh0eXBlb2YgbW9kdWxlICE9ICd1bmRlZmluZWQnICYmIG1vZHVsZVsnZXhwb3J0cyddKSBtb2R1bGVbJ2V4cG9ydHMnXSA9IG1ha2UoKTtlbHNlIHJvb3RbbmFtZV0gPSBtYWtlKCk7XG59KHRoaXMsICd2ZXJnZScsIGZ1bmN0aW9uICgpIHtcbiAgdmFyIHhwb3J0cyA9IHt9LFxuICAgIHdpbiA9IHR5cGVvZiB3aW5kb3cgIT0gJ3VuZGVmaW5lZCcgJiYgd2luZG93LFxuICAgIGRvYyA9IHR5cGVvZiBkb2N1bWVudCAhPSAndW5kZWZpbmVkJyAmJiBkb2N1bWVudCxcbiAgICBkb2NFbGVtID0gZG9jICYmIGRvYy5kb2N1bWVudEVsZW1lbnQsXG4gICAgbWF0Y2hNZWRpYSA9IHdpblsnbWF0Y2hNZWRpYSddIHx8IHdpblsnbXNNYXRjaE1lZGlhJ10sXG4gICAgbXEgPSBtYXRjaE1lZGlhID8gZnVuY3Rpb24gKHEpIHtcbiAgICAgIHJldHVybiAhIW1hdGNoTWVkaWEuY2FsbCh3aW4sIHEpLm1hdGNoZXM7XG4gICAgfSA6IGZ1bmN0aW9uICgpIHtcbiAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9LFxuICAgIHZpZXdwb3J0VyA9IHhwb3J0c1sndmlld3BvcnRXJ10gPSBmdW5jdGlvbiAoKSB7XG4gICAgICB2YXIgYSA9IGRvY0VsZW1bJ2NsaWVudFdpZHRoJ10sXG4gICAgICAgIGIgPSB3aW5bJ2lubmVyV2lkdGgnXTtcbiAgICAgIHJldHVybiBhIDwgYiA/IGIgOiBhO1xuICAgIH0sXG4gICAgdmlld3BvcnRIID0geHBvcnRzWyd2aWV3cG9ydEgnXSA9IGZ1bmN0aW9uICgpIHtcbiAgICAgIHZhciBhID0gZG9jRWxlbVsnY2xpZW50SGVpZ2h0J10sXG4gICAgICAgIGIgPSB3aW5bJ2lubmVySGVpZ2h0J107XG4gICAgICByZXR1cm4gYSA8IGIgPyBiIDogYTtcbiAgICB9O1xuXG4gIC8qKlxuICAgKiBUZXN0IGlmIGEgbWVkaWEgcXVlcnkgaXMgYWN0aXZlLiBMaWtlIE1vZGVybml6ci5tcVxyXG4gICAqIEBzaW5jZSAxLjYuMFxyXG4gICAqIEByZXR1cm4ge2Jvb2xlYW59XHJcbiAgICovXG4gIHhwb3J0c1snbXEnXSA9IG1xO1xuXG4gIC8qKlxuICAgKiBOb3JtYWxpemVkIG1hdGNoTWVkaWFcclxuICAgKiBAc2luY2UgMS42LjBcclxuICAgKiBAcmV0dXJuIHtNZWRpYVF1ZXJ5TGlzdHxPYmplY3R9XHJcbiAgICovXG4gIHhwb3J0c1snbWF0Y2hNZWRpYSddID0gbWF0Y2hNZWRpYSA/IGZ1bmN0aW9uICgpIHtcbiAgICAvLyBtYXRjaE1lZGlhIG11c3QgYmUgYmluZGVkIHRvIHdpbmRvd1xuICAgIHJldHVybiBtYXRjaE1lZGlhLmFwcGx5KHdpbiwgYXJndW1lbnRzKTtcbiAgfSA6IGZ1bmN0aW9uICgpIHtcbiAgICAvLyBHcmFjZWZ1bGx5IGRlZ3JhZGUgdG8gcGxhaW4gb2JqZWN0XG4gICAgcmV0dXJuIHt9O1xuICB9O1xuXG4gIC8qKlxyXG4gICAqIEBzaW5jZSAxLjguMFxyXG4gICAqIEByZXR1cm4ge3t3aWR0aDpudW1iZXIsIGhlaWdodDpudW1iZXJ9fVxyXG4gICAqL1xuICBmdW5jdGlvbiB2aWV3cG9ydCgpIHtcbiAgICByZXR1cm4ge1xuICAgICAgJ3dpZHRoJzogdmlld3BvcnRXKCksXG4gICAgICAnaGVpZ2h0Jzogdmlld3BvcnRIKClcbiAgICB9O1xuICB9XG4gIHhwb3J0c1sndmlld3BvcnQnXSA9IHZpZXdwb3J0O1xuXG4gIC8qKlxuICAgKiBDcm9zcy1icm93c2VyIHdpbmRvdy5zY3JvbGxYXHJcbiAgICogQHNpbmNlIDEuMC4wXHJcbiAgICogQHJldHVybiB7bnVtYmVyfVxyXG4gICAqL1xuICB4cG9ydHNbJ3Njcm9sbFgnXSA9IGZ1bmN0aW9uICgpIHtcbiAgICByZXR1cm4gd2luLnBhZ2VYT2Zmc2V0IHx8IGRvY0VsZW0uc2Nyb2xsTGVmdDtcbiAgfTtcblxuICAvKipcbiAgICogQ3Jvc3MtYnJvd3NlciB3aW5kb3cuc2Nyb2xsWVxyXG4gICAqIEBzaW5jZSAxLjAuMFxyXG4gICAqIEByZXR1cm4ge251bWJlcn1cclxuICAgKi9cbiAgeHBvcnRzWydzY3JvbGxZJ10gPSBmdW5jdGlvbiAoKSB7XG4gICAgcmV0dXJuIHdpbi5wYWdlWU9mZnNldCB8fCBkb2NFbGVtLnNjcm9sbFRvcDtcbiAgfTtcblxuICAvKipcclxuICAgKiBAcGFyYW0ge3t0b3A6bnVtYmVyLCByaWdodDpudW1iZXIsIGJvdHRvbTpudW1iZXIsIGxlZnQ6bnVtYmVyfX0gY29vcmRzXHJcbiAgICogQHBhcmFtIHtudW1iZXI9fSBjdXNoaW9uIGFkanVzdG1lbnRcclxuICAgKiBAcmV0dXJuIHtPYmplY3R9XHJcbiAgICovXG4gIGZ1bmN0aW9uIGNhbGlicmF0ZShjb29yZHMsIGN1c2hpb24pIHtcbiAgICB2YXIgbyA9IHt9O1xuICAgIGN1c2hpb24gPSArY3VzaGlvbiB8fCAwO1xuICAgIG9bJ3dpZHRoJ10gPSAob1sncmlnaHQnXSA9IGNvb3Jkc1sncmlnaHQnXSArIGN1c2hpb24pIC0gKG9bJ2xlZnQnXSA9IGNvb3Jkc1snbGVmdCddIC0gY3VzaGlvbik7XG4gICAgb1snaGVpZ2h0J10gPSAob1snYm90dG9tJ10gPSBjb29yZHNbJ2JvdHRvbSddICsgY3VzaGlvbikgLSAob1sndG9wJ10gPSBjb29yZHNbJ3RvcCddIC0gY3VzaGlvbik7XG4gICAgcmV0dXJuIG87XG4gIH1cblxuICAvKipcclxuICAgKiBDcm9zcy1icm93c2VyIGVsZW1lbnQuZ2V0Qm91bmRpbmdDbGllbnRSZWN0IHBsdXMgb3B0aW9uYWwgY3VzaGlvbi5cclxuICAgKiBDb29yZHMgYXJlIHJlbGF0aXZlIHRvIHRoZSB0b3AtbGVmdCBjb3JuZXIgb2YgdGhlIHZpZXdwb3J0LlxyXG4gICAqIEBzaW5jZSAxLjAuMFxyXG4gICAqIEBwYXJhbSB7RWxlbWVudHxPYmplY3R9IGVsIGVsZW1lbnQgb3Igc3RhY2sgKHVzZXMgZmlyc3QgaXRlbSlcclxuICAgKiBAcGFyYW0ge251bWJlcj19IGN1c2hpb24gKy8tIHBpeGVsIGFkanVzdG1lbnQgYW1vdW50XHJcbiAgICogQHJldHVybiB7T2JqZWN0fGJvb2xlYW59XHJcbiAgICovXG4gIGZ1bmN0aW9uIHJlY3RhbmdsZShlbCwgY3VzaGlvbikge1xuICAgIGVsID0gZWwgJiYgIWVsLm5vZGVUeXBlID8gZWxbMF0gOiBlbDtcbiAgICBpZiAoIWVsIHx8IDEgIT09IGVsLm5vZGVUeXBlKSByZXR1cm4gZmFsc2U7XG4gICAgcmV0dXJuIGNhbGlicmF0ZShlbC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKSwgY3VzaGlvbik7XG4gIH1cbiAgeHBvcnRzWydyZWN0YW5nbGUnXSA9IHJlY3RhbmdsZTtcblxuICAvKipcclxuICAgKiBHZXQgdGhlIHZpZXdwb3J0IGFzcGVjdCByYXRpbyAob3IgdGhlIGFzcGVjdCByYXRpbyBvZiBhbiBvYmplY3Qgb3IgZWxlbWVudClcclxuICAgKiBAc2luY2UgMS43LjBcclxuICAgKiBAcGFyYW0geyhFbGVtZW50fE9iamVjdCk9fSBvIG9wdGlvbmFsIG9iamVjdCB3aXRoIHdpZHRoL2hlaWdodCBwcm9wcyBvciBtZXRob2RzXHJcbiAgICogQHJldHVybiB7bnVtYmVyfVxyXG4gICAqIEBsaW5rIGh0dHA6Ly93My5vcmcvVFIvY3NzMy1tZWRpYXF1ZXJpZXMvI29yaWVudGF0aW9uXHJcbiAgICovXG4gIGZ1bmN0aW9uIGFzcGVjdChvKSB7XG4gICAgbyA9IG51bGwgPT0gbyA/IHZpZXdwb3J0KCkgOiAxID09PSBvLm5vZGVUeXBlID8gcmVjdGFuZ2xlKG8pIDogbztcbiAgICB2YXIgaCA9IG9bJ2hlaWdodCddLFxuICAgICAgdyA9IG9bJ3dpZHRoJ107XG4gICAgaCA9IHR5cGVvZiBoID09ICdmdW5jdGlvbicgPyBoLmNhbGwobykgOiBoO1xuICAgIHcgPSB0eXBlb2YgdyA9PSAnZnVuY3Rpb24nID8gdy5jYWxsKG8pIDogdztcbiAgICByZXR1cm4gdyAvIGg7XG4gIH1cbiAgeHBvcnRzWydhc3BlY3QnXSA9IGFzcGVjdDtcblxuICAvKipcclxuICAgKiBUZXN0IGlmIGFuIGVsZW1lbnQgaXMgaW4gdGhlIHNhbWUgeC1heGlzIHNlY3Rpb24gYXMgdGhlIHZpZXdwb3J0LlxyXG4gICAqIEBzaW5jZSAxLjAuMFxyXG4gICAqIEBwYXJhbSB7RWxlbWVudHxPYmplY3R9IGVsXHJcbiAgICogQHBhcmFtIHtudW1iZXI9fSBjdXNoaW9uXHJcbiAgICogQHJldHVybiB7Ym9vbGVhbn1cclxuICAgKi9cbiAgeHBvcnRzWydpblgnXSA9IGZ1bmN0aW9uIChlbCwgY3VzaGlvbikge1xuICAgIHZhciByID0gcmVjdGFuZ2xlKGVsLCBjdXNoaW9uKTtcbiAgICByZXR1cm4gISFyICYmIHIucmlnaHQgPj0gMCAmJiByLmxlZnQgPD0gdmlld3BvcnRXKCk7XG4gIH07XG5cbiAgLyoqXHJcbiAgICogVGVzdCBpZiBhbiBlbGVtZW50IGlzIGluIHRoZSBzYW1lIHktYXhpcyBzZWN0aW9uIGFzIHRoZSB2aWV3cG9ydC5cclxuICAgKiBAc2luY2UgMS4wLjBcclxuICAgKiBAcGFyYW0ge0VsZW1lbnR8T2JqZWN0fSBlbFxyXG4gICAqIEBwYXJhbSB7bnVtYmVyPX0gY3VzaGlvblxyXG4gICAqIEByZXR1cm4ge2Jvb2xlYW59XHJcbiAgICovXG4gIHhwb3J0c1snaW5ZJ10gPSBmdW5jdGlvbiAoZWwsIGN1c2hpb24pIHtcbiAgICB2YXIgciA9IHJlY3RhbmdsZShlbCwgY3VzaGlvbik7XG4gICAgcmV0dXJuICEhciAmJiByLmJvdHRvbSA+PSAwICYmIHIudG9wIDw9IHZpZXdwb3J0SCgpO1xuICB9O1xuXG4gIC8qKlxyXG4gICAqIFRlc3QgaWYgYW4gZWxlbWVudCBpcyBpbiB0aGUgdmlld3BvcnQuXHJcbiAgICogQHNpbmNlIDEuMC4wXHJcbiAgICogQHBhcmFtIHtFbGVtZW50fE9iamVjdH0gZWxcclxuICAgKiBAcGFyYW0ge251bWJlcj19IGN1c2hpb25cclxuICAgKiBAcmV0dXJuIHtib29sZWFufVxyXG4gICAqL1xuICB4cG9ydHNbJ2luVmlld3BvcnQnXSA9IGZ1bmN0aW9uIChlbCwgY3VzaGlvbikge1xuICAgIC8vIEVxdWl2IHRvIGBpblgoZWwsIGN1c2hpb24pICYmIGluWShlbCwgY3VzaGlvbilgIGJ1dCBqdXN0IG1hbnVhbGx5IGRvIGJvdGhcbiAgICAvLyB0byBhdm9pZCBjYWxsaW5nIHJlY3RhbmdsZSgpIHR3aWNlLiBJdCBnemlwcyBqdXN0IGFzIHNtYWxsIGxpa2UgdGhpcy5cbiAgICB2YXIgciA9IHJlY3RhbmdsZShlbCwgY3VzaGlvbik7XG4gICAgcmV0dXJuICEhciAmJiByLmJvdHRvbSA+PSAwICYmIHIucmlnaHQgPj0gMCAmJiByLnRvcCA8PSB2aWV3cG9ydEgoKSAmJiByLmxlZnQgPD0gdmlld3BvcnRXKCk7XG4gIH07XG4gIHJldHVybiB4cG9ydHM7XG59KTsiLCJcInVzZSBzdHJpY3RcIjtcblxuZnVuY3Rpb24gX3R5cGVvZihvKSB7IFwiQGJhYmVsL2hlbHBlcnMgLSB0eXBlb2ZcIjsgcmV0dXJuIF90eXBlb2YgPSBcImZ1bmN0aW9uXCIgPT0gdHlwZW9mIFN5bWJvbCAmJiBcInN5bWJvbFwiID09IHR5cGVvZiBTeW1ib2wuaXRlcmF0b3IgPyBmdW5jdGlvbiAobykgeyByZXR1cm4gdHlwZW9mIG87IH0gOiBmdW5jdGlvbiAobykgeyByZXR1cm4gbyAmJiBcImZ1bmN0aW9uXCIgPT0gdHlwZW9mIFN5bWJvbCAmJiBvLmNvbnN0cnVjdG9yID09PSBTeW1ib2wgJiYgbyAhPT0gU3ltYm9sLnByb3RvdHlwZSA/IFwic3ltYm9sXCIgOiB0eXBlb2YgbzsgfSwgX3R5cGVvZihvKTsgfVxuLyohIHBpY3R1cmVmaWxsIC0gdjMuMC4yIC0gMjAxNi0wMi0xMlxuICogaHR0cHM6Ly9zY290dGplaGwuZ2l0aHViLmlvL3BpY3R1cmVmaWxsL1xuICogQ29weXJpZ2h0IChjKSAyMDE2IGh0dHBzOi8vZ2l0aHViLmNvbS9zY290dGplaGwvcGljdHVyZWZpbGwvYmxvYi9tYXN0ZXIvQXV0aG9ycy50eHQ7IExpY2Vuc2VkIE1JVFxuICovXG4hZnVuY3Rpb24gKGEpIHtcbiAgdmFyIGIgPSBuYXZpZ2F0b3IudXNlckFnZW50O1xuICBhLkhUTUxQaWN0dXJlRWxlbWVudCAmJiAvZWNrby8udGVzdChiKSAmJiBiLm1hdGNoKC9ydlxcOihcXGQrKS8pICYmIFJlZ0V4cC4kMSA8IDQ1ICYmIGFkZEV2ZW50TGlzdGVuZXIoXCJyZXNpemVcIiwgZnVuY3Rpb24gKCkge1xuICAgIHZhciBiLFxuICAgICAgYyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoXCJzb3VyY2VcIiksXG4gICAgICBkID0gZnVuY3Rpb24gZChhKSB7XG4gICAgICAgIHZhciBiLFxuICAgICAgICAgIGQsXG4gICAgICAgICAgZSA9IGEucGFyZW50Tm9kZTtcbiAgICAgICAgXCJQSUNUVVJFXCIgPT09IGUubm9kZU5hbWUudG9VcHBlckNhc2UoKSA/IChiID0gYy5jbG9uZU5vZGUoKSwgZS5pbnNlcnRCZWZvcmUoYiwgZS5maXJzdEVsZW1lbnRDaGlsZCksIHNldFRpbWVvdXQoZnVuY3Rpb24gKCkge1xuICAgICAgICAgIGUucmVtb3ZlQ2hpbGQoYik7XG4gICAgICAgIH0pKSA6ICghYS5fcGZMYXN0U2l6ZSB8fCBhLm9mZnNldFdpZHRoID4gYS5fcGZMYXN0U2l6ZSkgJiYgKGEuX3BmTGFzdFNpemUgPSBhLm9mZnNldFdpZHRoLCBkID0gYS5zaXplcywgYS5zaXplcyArPSBcIiwxMDB2d1wiLCBzZXRUaW1lb3V0KGZ1bmN0aW9uICgpIHtcbiAgICAgICAgICBhLnNpemVzID0gZDtcbiAgICAgICAgfSkpO1xuICAgICAgfSxcbiAgICAgIGUgPSBmdW5jdGlvbiBlKCkge1xuICAgICAgICB2YXIgYSxcbiAgICAgICAgICBiID0gZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbChcInBpY3R1cmUgPiBpbWcsIGltZ1tzcmNzZXRdW3NpemVzXVwiKTtcbiAgICAgICAgZm9yIChhID0gMDsgYSA8IGIubGVuZ3RoOyBhKyspIGQoYlthXSk7XG4gICAgICB9LFxuICAgICAgZiA9IGZ1bmN0aW9uIGYoKSB7XG4gICAgICAgIGNsZWFyVGltZW91dChiKSwgYiA9IHNldFRpbWVvdXQoZSwgOTkpO1xuICAgICAgfSxcbiAgICAgIGcgPSBhLm1hdGNoTWVkaWEgJiYgbWF0Y2hNZWRpYShcIihvcmllbnRhdGlvbjogbGFuZHNjYXBlKVwiKSxcbiAgICAgIGggPSBmdW5jdGlvbiBoKCkge1xuICAgICAgICBmKCksIGcgJiYgZy5hZGRMaXN0ZW5lciAmJiBnLmFkZExpc3RlbmVyKGYpO1xuICAgICAgfTtcbiAgICByZXR1cm4gYy5zcmNzZXQgPSBcImRhdGE6aW1hZ2UvZ2lmO2Jhc2U2NCxSMGxHT0RsaEFRQUJBQUFBQUNINUJBRUtBQUVBTEFBQUFBQUJBQUVBQUFJQ1RBRUFPdz09XCIsIC9eW2N8aV18ZCQvLnRlc3QoZG9jdW1lbnQucmVhZHlTdGF0ZSB8fCBcIlwiKSA/IGgoKSA6IGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoXCJET01Db250ZW50TG9hZGVkXCIsIGgpLCBmO1xuICB9KCkpO1xufSh3aW5kb3cpLCBmdW5jdGlvbiAoYSwgYiwgYykge1xuICBcInVzZSBzdHJpY3RcIjtcblxuICBmdW5jdGlvbiBkKGEpIHtcbiAgICByZXR1cm4gXCIgXCIgPT09IGEgfHwgXCJcdFwiID09PSBhIHx8IFwiXFxuXCIgPT09IGEgfHwgXCJcXGZcIiA9PT0gYSB8fCBcIlxcclwiID09PSBhO1xuICB9XG4gIGZ1bmN0aW9uIGUoYiwgYykge1xuICAgIHZhciBkID0gbmV3IGEuSW1hZ2UoKTtcbiAgICByZXR1cm4gZC5vbmVycm9yID0gZnVuY3Rpb24gKCkge1xuICAgICAgQVtiXSA9ICExLCBiYSgpO1xuICAgIH0sIGQub25sb2FkID0gZnVuY3Rpb24gKCkge1xuICAgICAgQVtiXSA9IDEgPT09IGQud2lkdGgsIGJhKCk7XG4gICAgfSwgZC5zcmMgPSBjLCBcInBlbmRpbmdcIjtcbiAgfVxuICBmdW5jdGlvbiBmKCkge1xuICAgIE0gPSAhMSwgUCA9IGEuZGV2aWNlUGl4ZWxSYXRpbywgTiA9IHt9LCBPID0ge30sIHMuRFBSID0gUCB8fCAxLCBRLndpZHRoID0gTWF0aC5tYXgoYS5pbm5lcldpZHRoIHx8IDAsIHouY2xpZW50V2lkdGgpLCBRLmhlaWdodCA9IE1hdGgubWF4KGEuaW5uZXJIZWlnaHQgfHwgMCwgei5jbGllbnRIZWlnaHQpLCBRLnZ3ID0gUS53aWR0aCAvIDEwMCwgUS52aCA9IFEuaGVpZ2h0IC8gMTAwLCByID0gW1EuaGVpZ2h0LCBRLndpZHRoLCBQXS5qb2luKFwiLVwiKSwgUS5lbSA9IHMuZ2V0RW1WYWx1ZSgpLCBRLnJlbSA9IFEuZW07XG4gIH1cbiAgZnVuY3Rpb24gZyhhLCBiLCBjLCBkKSB7XG4gICAgdmFyIGUsIGYsIGcsIGg7XG4gICAgcmV0dXJuIFwic2F2ZURhdGFcIiA9PT0gQi5hbGdvcml0aG0gPyBhID4gMi43ID8gaCA9IGMgKyAxIDogKGYgPSBiIC0gYywgZSA9IE1hdGgucG93KGEgLSAuNiwgMS41KSwgZyA9IGYgKiBlLCBkICYmIChnICs9IC4xICogZSksIGggPSBhICsgZykgOiBoID0gYyA+IDEgPyBNYXRoLnNxcnQoYSAqIGIpIDogYSwgaCA+IGM7XG4gIH1cbiAgZnVuY3Rpb24gaChhKSB7XG4gICAgdmFyIGIsXG4gICAgICBjID0gcy5nZXRTZXQoYSksXG4gICAgICBkID0gITE7XG4gICAgXCJwZW5kaW5nXCIgIT09IGMgJiYgKGQgPSByLCBjICYmIChiID0gcy5zZXRSZXMoYyksIHMuYXBwbHlTZXRDYW5kaWRhdGUoYiwgYSkpKSwgYVtzLm5zXS5ldmFsZWQgPSBkO1xuICB9XG4gIGZ1bmN0aW9uIGkoYSwgYikge1xuICAgIHJldHVybiBhLnJlcyAtIGIucmVzO1xuICB9XG4gIGZ1bmN0aW9uIGooYSwgYiwgYykge1xuICAgIHZhciBkO1xuICAgIHJldHVybiAhYyAmJiBiICYmIChjID0gYVtzLm5zXS5zZXRzLCBjID0gYyAmJiBjW2MubGVuZ3RoIC0gMV0pLCBkID0gayhiLCBjKSwgZCAmJiAoYiA9IHMubWFrZVVybChiKSwgYVtzLm5zXS5jdXJTcmMgPSBiLCBhW3MubnNdLmN1ckNhbiA9IGQsIGQucmVzIHx8IGFhKGQsIGQuc2V0LnNpemVzKSksIGQ7XG4gIH1cbiAgZnVuY3Rpb24gayhhLCBiKSB7XG4gICAgdmFyIGMsIGQsIGU7XG4gICAgaWYgKGEgJiYgYikgZm9yIChlID0gcy5wYXJzZVNldChiKSwgYSA9IHMubWFrZVVybChhKSwgYyA9IDA7IGMgPCBlLmxlbmd0aDsgYysrKSBpZiAoYSA9PT0gcy5tYWtlVXJsKGVbY10udXJsKSkge1xuICAgICAgZCA9IGVbY107XG4gICAgICBicmVhaztcbiAgICB9XG4gICAgcmV0dXJuIGQ7XG4gIH1cbiAgZnVuY3Rpb24gbChhLCBiKSB7XG4gICAgdmFyIGMsXG4gICAgICBkLFxuICAgICAgZSxcbiAgICAgIGYsXG4gICAgICBnID0gYS5nZXRFbGVtZW50c0J5VGFnTmFtZShcInNvdXJjZVwiKTtcbiAgICBmb3IgKGMgPSAwLCBkID0gZy5sZW5ndGg7IGQgPiBjOyBjKyspIGUgPSBnW2NdLCBlW3MubnNdID0gITAsIGYgPSBlLmdldEF0dHJpYnV0ZShcInNyY3NldFwiKSwgZiAmJiBiLnB1c2goe1xuICAgICAgc3Jjc2V0OiBmLFxuICAgICAgbWVkaWE6IGUuZ2V0QXR0cmlidXRlKFwibWVkaWFcIiksXG4gICAgICB0eXBlOiBlLmdldEF0dHJpYnV0ZShcInR5cGVcIiksXG4gICAgICBzaXplczogZS5nZXRBdHRyaWJ1dGUoXCJzaXplc1wiKVxuICAgIH0pO1xuICB9XG4gIGZ1bmN0aW9uIG0oYSwgYikge1xuICAgIGZ1bmN0aW9uIGMoYikge1xuICAgICAgdmFyIGMsXG4gICAgICAgIGQgPSBiLmV4ZWMoYS5zdWJzdHJpbmcobSkpO1xuICAgICAgcmV0dXJuIGQgPyAoYyA9IGRbMF0sIG0gKz0gYy5sZW5ndGgsIGMpIDogdm9pZCAwO1xuICAgIH1cbiAgICBmdW5jdGlvbiBlKCkge1xuICAgICAgdmFyIGEsXG4gICAgICAgIGMsXG4gICAgICAgIGQsXG4gICAgICAgIGUsXG4gICAgICAgIGYsXG4gICAgICAgIGksXG4gICAgICAgIGosXG4gICAgICAgIGssXG4gICAgICAgIGwsXG4gICAgICAgIG0gPSAhMSxcbiAgICAgICAgbyA9IHt9O1xuICAgICAgZm9yIChlID0gMDsgZSA8IGgubGVuZ3RoOyBlKyspIGYgPSBoW2VdLCBpID0gZltmLmxlbmd0aCAtIDFdLCBqID0gZi5zdWJzdHJpbmcoMCwgZi5sZW5ndGggLSAxKSwgayA9IHBhcnNlSW50KGosIDEwKSwgbCA9IHBhcnNlRmxvYXQoaiksIFgudGVzdChqKSAmJiBcIndcIiA9PT0gaSA/ICgoYSB8fCBjKSAmJiAobSA9ICEwKSwgMCA9PT0gayA/IG0gPSAhMCA6IGEgPSBrKSA6IFkudGVzdChqKSAmJiBcInhcIiA9PT0gaSA/ICgoYSB8fCBjIHx8IGQpICYmIChtID0gITApLCAwID4gbCA/IG0gPSAhMCA6IGMgPSBsKSA6IFgudGVzdChqKSAmJiBcImhcIiA9PT0gaSA/ICgoZCB8fCBjKSAmJiAobSA9ICEwKSwgMCA9PT0gayA/IG0gPSAhMCA6IGQgPSBrKSA6IG0gPSAhMDtcbiAgICAgIG0gfHwgKG8udXJsID0gZywgYSAmJiAoby53ID0gYSksIGMgJiYgKG8uZCA9IGMpLCBkICYmIChvLmggPSBkKSwgZCB8fCBjIHx8IGEgfHwgKG8uZCA9IDEpLCAxID09PSBvLmQgJiYgKGIuaGFzMXggPSAhMCksIG8uc2V0ID0gYiwgbi5wdXNoKG8pKTtcbiAgICB9XG4gICAgZnVuY3Rpb24gZigpIHtcbiAgICAgIGZvciAoYyhUKSwgaSA9IFwiXCIsIGogPSBcImluIGRlc2NyaXB0b3JcIjs7KSB7XG4gICAgICAgIGlmIChrID0gYS5jaGFyQXQobSksIFwiaW4gZGVzY3JpcHRvclwiID09PSBqKSB7XG4gICAgICAgICAgaWYgKGQoaykpIGkgJiYgKGgucHVzaChpKSwgaSA9IFwiXCIsIGogPSBcImFmdGVyIGRlc2NyaXB0b3JcIik7ZWxzZSB7XG4gICAgICAgICAgICBpZiAoXCIsXCIgPT09IGspIHJldHVybiBtICs9IDEsIGkgJiYgaC5wdXNoKGkpLCB2b2lkIGUoKTtcbiAgICAgICAgICAgIGlmIChcIihcIiA9PT0gaykgaSArPSBrLCBqID0gXCJpbiBwYXJlbnNcIjtlbHNlIHtcbiAgICAgICAgICAgICAgaWYgKFwiXCIgPT09IGspIHJldHVybiBpICYmIGgucHVzaChpKSwgdm9pZCBlKCk7XG4gICAgICAgICAgICAgIGkgKz0gaztcbiAgICAgICAgICAgIH1cbiAgICAgICAgICB9XG4gICAgICAgIH0gZWxzZSBpZiAoXCJpbiBwYXJlbnNcIiA9PT0gaikge1xuICAgICAgICAgIGlmIChcIilcIiA9PT0gaykgaSArPSBrLCBqID0gXCJpbiBkZXNjcmlwdG9yXCI7ZWxzZSB7XG4gICAgICAgICAgICBpZiAoXCJcIiA9PT0gaykgcmV0dXJuIGgucHVzaChpKSwgdm9pZCBlKCk7XG4gICAgICAgICAgICBpICs9IGs7XG4gICAgICAgICAgfVxuICAgICAgICB9IGVsc2UgaWYgKFwiYWZ0ZXIgZGVzY3JpcHRvclwiID09PSBqKSBpZiAoZChrKSkgO2Vsc2Uge1xuICAgICAgICAgIGlmIChcIlwiID09PSBrKSByZXR1cm4gdm9pZCBlKCk7XG4gICAgICAgICAgaiA9IFwiaW4gZGVzY3JpcHRvclwiLCBtIC09IDE7XG4gICAgICAgIH1cbiAgICAgICAgbSArPSAxO1xuICAgICAgfVxuICAgIH1cbiAgICBmb3IgKHZhciBnLCBoLCBpLCBqLCBrLCBsID0gYS5sZW5ndGgsIG0gPSAwLCBuID0gW107Oykge1xuICAgICAgaWYgKGMoVSksIG0gPj0gbCkgcmV0dXJuIG47XG4gICAgICBnID0gYyhWKSwgaCA9IFtdLCBcIixcIiA9PT0gZy5zbGljZSgtMSkgPyAoZyA9IGcucmVwbGFjZShXLCBcIlwiKSwgZSgpKSA6IGYoKTtcbiAgICB9XG4gIH1cbiAgZnVuY3Rpb24gbihhKSB7XG4gICAgZnVuY3Rpb24gYihhKSB7XG4gICAgICBmdW5jdGlvbiBiKCkge1xuICAgICAgICBmICYmIChnLnB1c2goZiksIGYgPSBcIlwiKTtcbiAgICAgIH1cbiAgICAgIGZ1bmN0aW9uIGMoKSB7XG4gICAgICAgIGdbMF0gJiYgKGgucHVzaChnKSwgZyA9IFtdKTtcbiAgICAgIH1cbiAgICAgIGZvciAodmFyIGUsIGYgPSBcIlwiLCBnID0gW10sIGggPSBbXSwgaSA9IDAsIGogPSAwLCBrID0gITE7Oykge1xuICAgICAgICBpZiAoZSA9IGEuY2hhckF0KGopLCBcIlwiID09PSBlKSByZXR1cm4gYigpLCBjKCksIGg7XG4gICAgICAgIGlmIChrKSB7XG4gICAgICAgICAgaWYgKFwiKlwiID09PSBlICYmIFwiL1wiID09PSBhW2ogKyAxXSkge1xuICAgICAgICAgICAgayA9ICExLCBqICs9IDIsIGIoKTtcbiAgICAgICAgICAgIGNvbnRpbnVlO1xuICAgICAgICAgIH1cbiAgICAgICAgICBqICs9IDE7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgaWYgKGQoZSkpIHtcbiAgICAgICAgICAgIGlmIChhLmNoYXJBdChqIC0gMSkgJiYgZChhLmNoYXJBdChqIC0gMSkpIHx8ICFmKSB7XG4gICAgICAgICAgICAgIGogKz0gMTtcbiAgICAgICAgICAgICAgY29udGludWU7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBpZiAoMCA9PT0gaSkge1xuICAgICAgICAgICAgICBiKCksIGogKz0gMTtcbiAgICAgICAgICAgICAgY29udGludWU7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBlID0gXCIgXCI7XG4gICAgICAgICAgfSBlbHNlIGlmIChcIihcIiA9PT0gZSkgaSArPSAxO2Vsc2UgaWYgKFwiKVwiID09PSBlKSBpIC09IDE7ZWxzZSB7XG4gICAgICAgICAgICBpZiAoXCIsXCIgPT09IGUpIHtcbiAgICAgICAgICAgICAgYigpLCBjKCksIGogKz0gMTtcbiAgICAgICAgICAgICAgY29udGludWU7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBpZiAoXCIvXCIgPT09IGUgJiYgXCIqXCIgPT09IGEuY2hhckF0KGogKyAxKSkge1xuICAgICAgICAgICAgICBrID0gITAsIGogKz0gMjtcbiAgICAgICAgICAgICAgY29udGludWU7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfVxuICAgICAgICAgIGYgKz0gZSwgaiArPSAxO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuICAgIGZ1bmN0aW9uIGMoYSkge1xuICAgICAgcmV0dXJuIGsudGVzdChhKSAmJiBwYXJzZUZsb2F0KGEpID49IDAgPyAhMCA6IGwudGVzdChhKSA/ICEwIDogXCIwXCIgPT09IGEgfHwgXCItMFwiID09PSBhIHx8IFwiKzBcIiA9PT0gYSA/ICEwIDogITE7XG4gICAgfVxuICAgIHZhciBlLFxuICAgICAgZixcbiAgICAgIGcsXG4gICAgICBoLFxuICAgICAgaSxcbiAgICAgIGosXG4gICAgICBrID0gL14oPzpbKy1dP1swLTldK3xbMC05XSpcXC5bMC05XSspKD86W2VFXVsrLV0/WzAtOV0rKT8oPzpjaHxjbXxlbXxleHxpbnxtbXxwY3xwdHxweHxyZW18dmh8dm1pbnx2bWF4fHZ3KSQvaSxcbiAgICAgIGwgPSAvXmNhbGNcXCgoPzpbMC05YS16IFxcLlxcK1xcLVxcKlxcL1xcKFxcKV0rKVxcKSQvaTtcbiAgICBmb3IgKGYgPSBiKGEpLCBnID0gZi5sZW5ndGgsIGUgPSAwOyBnID4gZTsgZSsrKSBpZiAoaCA9IGZbZV0sIGkgPSBoW2gubGVuZ3RoIC0gMV0sIGMoaSkpIHtcbiAgICAgIGlmIChqID0gaSwgaC5wb3AoKSwgMCA9PT0gaC5sZW5ndGgpIHJldHVybiBqO1xuICAgICAgaWYgKGggPSBoLmpvaW4oXCIgXCIpLCBzLm1hdGNoZXNNZWRpYShoKSkgcmV0dXJuIGo7XG4gICAgfVxuICAgIHJldHVybiBcIjEwMHZ3XCI7XG4gIH1cbiAgYi5jcmVhdGVFbGVtZW50KFwicGljdHVyZVwiKTtcbiAgdmFyIG8sXG4gICAgcCxcbiAgICBxLFxuICAgIHIsXG4gICAgcyA9IHt9LFxuICAgIHQgPSAhMSxcbiAgICB1ID0gZnVuY3Rpb24gdSgpIHt9LFxuICAgIHYgPSBiLmNyZWF0ZUVsZW1lbnQoXCJpbWdcIiksXG4gICAgdyA9IHYuZ2V0QXR0cmlidXRlLFxuICAgIHggPSB2LnNldEF0dHJpYnV0ZSxcbiAgICB5ID0gdi5yZW1vdmVBdHRyaWJ1dGUsXG4gICAgeiA9IGIuZG9jdW1lbnRFbGVtZW50LFxuICAgIEEgPSB7fSxcbiAgICBCID0ge1xuICAgICAgYWxnb3JpdGhtOiBcIlwiXG4gICAgfSxcbiAgICBDID0gXCJkYXRhLXBmc3JjXCIsXG4gICAgRCA9IEMgKyBcInNldFwiLFxuICAgIEUgPSBuYXZpZ2F0b3IudXNlckFnZW50LFxuICAgIEYgPSAvcmlkZW50Ly50ZXN0KEUpIHx8IC9lY2tvLy50ZXN0KEUpICYmIEUubWF0Y2goL3J2XFw6KFxcZCspLykgJiYgUmVnRXhwLiQxID4gMzUsXG4gICAgRyA9IFwiY3VycmVudFNyY1wiLFxuICAgIEggPSAvXFxzK1xcKz9cXGQrKGVcXGQrKT93LyxcbiAgICBJID0gLyhcXChbXildK1xcKSk/XFxzKiguKykvLFxuICAgIEogPSBhLnBpY3R1cmVmaWxsQ0ZHLFxuICAgIEsgPSBcInBvc2l0aW9uOmFic29sdXRlO2xlZnQ6MDt2aXNpYmlsaXR5OmhpZGRlbjtkaXNwbGF5OmJsb2NrO3BhZGRpbmc6MDtib3JkZXI6bm9uZTtmb250LXNpemU6MWVtO3dpZHRoOjFlbTtvdmVyZmxvdzpoaWRkZW47Y2xpcDpyZWN0KDBweCwgMHB4LCAwcHgsIDBweClcIixcbiAgICBMID0gXCJmb250LXNpemU6MTAwJSFpbXBvcnRhbnQ7XCIsXG4gICAgTSA9ICEwLFxuICAgIE4gPSB7fSxcbiAgICBPID0ge30sXG4gICAgUCA9IGEuZGV2aWNlUGl4ZWxSYXRpbyxcbiAgICBRID0ge1xuICAgICAgcHg6IDEsXG4gICAgICBcImluXCI6IDk2XG4gICAgfSxcbiAgICBSID0gYi5jcmVhdGVFbGVtZW50KFwiYVwiKSxcbiAgICBTID0gITEsXG4gICAgVCA9IC9eWyBcXHRcXG5cXHJcXHUwMDBjXSsvLFxuICAgIFUgPSAvXlssIFxcdFxcblxcclxcdTAwMGNdKy8sXG4gICAgViA9IC9eW14gXFx0XFxuXFxyXFx1MDAwY10rLyxcbiAgICBXID0gL1ssXSskLyxcbiAgICBYID0gL15cXGQrJC8sXG4gICAgWSA9IC9eLT8oPzpbMC05XSt8WzAtOV0qXFwuWzAtOV0rKSg/OltlRV1bKy1dP1swLTldKyk/JC8sXG4gICAgWiA9IGZ1bmN0aW9uIFooYSwgYiwgYywgZCkge1xuICAgICAgYS5hZGRFdmVudExpc3RlbmVyID8gYS5hZGRFdmVudExpc3RlbmVyKGIsIGMsIGQgfHwgITEpIDogYS5hdHRhY2hFdmVudCAmJiBhLmF0dGFjaEV2ZW50KFwib25cIiArIGIsIGMpO1xuICAgIH0sXG4gICAgJCA9IGZ1bmN0aW9uICQoYSkge1xuICAgICAgdmFyIGIgPSB7fTtcbiAgICAgIHJldHVybiBmdW5jdGlvbiAoYykge1xuICAgICAgICByZXR1cm4gYyBpbiBiIHx8IChiW2NdID0gYShjKSksIGJbY107XG4gICAgICB9O1xuICAgIH0sXG4gICAgXyA9IGZ1bmN0aW9uICgpIHtcbiAgICAgIHZhciBhID0gL14oW1xcZFxcLl0rKShlbXx2d3xweCkkLyxcbiAgICAgICAgYiA9IGZ1bmN0aW9uIGIoKSB7XG4gICAgICAgICAgZm9yICh2YXIgYSA9IGFyZ3VtZW50cywgYiA9IDAsIGMgPSBhWzBdOyAoKytiIGluIGEpOykgYyA9IGMucmVwbGFjZShhW2JdLCBhWysrYl0pO1xuICAgICAgICAgIHJldHVybiBjO1xuICAgICAgICB9LFxuICAgICAgICBjID0gJChmdW5jdGlvbiAoYSkge1xuICAgICAgICAgIHJldHVybiBcInJldHVybiBcIiArIGIoKGEgfHwgXCJcIikudG9Mb3dlckNhc2UoKSwgL1xcYmFuZFxcYi9nLCBcIiYmXCIsIC8sL2csIFwifHxcIiwgL21pbi0oW2Etei1cXHNdKyk6L2csIFwiZS4kMT49XCIsIC9tYXgtKFthLXotXFxzXSspOi9nLCBcImUuJDE8PVwiLCAvY2FsYyhbXildKykvZywgXCIoJDEpXCIsIC8oXFxkK1tcXC5dKltcXGRdKikoW2Etel0rKS9nLCBcIigkMSAqIGUuJDIpXCIsIC9eKD8hKGUuW2Etel18WzAtOVxcLiY9fD48XFwrXFwtXFwqXFwoXFwpXFwvXSkpLiovZ2ksIFwiXCIpICsgXCI7XCI7XG4gICAgICAgIH0pO1xuICAgICAgcmV0dXJuIGZ1bmN0aW9uIChiLCBkKSB7XG4gICAgICAgIHZhciBlO1xuICAgICAgICBpZiAoIShiIGluIE4pKSBpZiAoTltiXSA9ICExLCBkICYmIChlID0gYi5tYXRjaChhKSkpIE5bYl0gPSBlWzFdICogUVtlWzJdXTtlbHNlIHRyeSB7XG4gICAgICAgICAgTltiXSA9IG5ldyBGdW5jdGlvbihcImVcIiwgYyhiKSkoUSk7XG4gICAgICAgIH0gY2F0Y2ggKGYpIHt9XG4gICAgICAgIHJldHVybiBOW2JdO1xuICAgICAgfTtcbiAgICB9KCksXG4gICAgYWEgPSBmdW5jdGlvbiBhYShhLCBiKSB7XG4gICAgICByZXR1cm4gYS53ID8gKGEuY1dpZHRoID0gcy5jYWxjTGlzdExlbmd0aChiIHx8IFwiMTAwdndcIiksIGEucmVzID0gYS53IC8gYS5jV2lkdGgpIDogYS5yZXMgPSBhLmQsIGE7XG4gICAgfSxcbiAgICBiYSA9IGZ1bmN0aW9uIGJhKGEpIHtcbiAgICAgIGlmICh0KSB7XG4gICAgICAgIHZhciBjLFxuICAgICAgICAgIGQsXG4gICAgICAgICAgZSxcbiAgICAgICAgICBmID0gYSB8fCB7fTtcbiAgICAgICAgaWYgKGYuZWxlbWVudHMgJiYgMSA9PT0gZi5lbGVtZW50cy5ub2RlVHlwZSAmJiAoXCJJTUdcIiA9PT0gZi5lbGVtZW50cy5ub2RlTmFtZS50b1VwcGVyQ2FzZSgpID8gZi5lbGVtZW50cyA9IFtmLmVsZW1lbnRzXSA6IChmLmNvbnRleHQgPSBmLmVsZW1lbnRzLCBmLmVsZW1lbnRzID0gbnVsbCkpLCBjID0gZi5lbGVtZW50cyB8fCBzLnFzYShmLmNvbnRleHQgfHwgYiwgZi5yZWV2YWx1YXRlIHx8IGYucmVzZWxlY3QgPyBzLnNlbCA6IHMuc2VsU2hvcnQpLCBlID0gYy5sZW5ndGgpIHtcbiAgICAgICAgICBmb3IgKHMuc2V0dXBSdW4oZiksIFMgPSAhMCwgZCA9IDA7IGUgPiBkOyBkKyspIHMuZmlsbEltZyhjW2RdLCBmKTtcbiAgICAgICAgICBzLnRlYXJkb3duUnVuKGYpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfTtcbiAgbyA9IGEuY29uc29sZSAmJiBjb25zb2xlLndhcm4gPyBmdW5jdGlvbiAoYSkge1xuICAgIGNvbnNvbGUud2FybihhKTtcbiAgfSA6IHUsIEcgaW4gdiB8fCAoRyA9IFwic3JjXCIpLCBBW1wiaW1hZ2UvanBlZ1wiXSA9ICEwLCBBW1wiaW1hZ2UvZ2lmXCJdID0gITAsIEFbXCJpbWFnZS9wbmdcIl0gPSAhMCwgQVtcImltYWdlL3N2Zyt4bWxcIl0gPSBiLmltcGxlbWVudGF0aW9uLmhhc0ZlYXR1cmUoXCJodHRwOi8vd3d3LnczLm9yZy9UUi9TVkcxMS9mZWF0dXJlI0ltYWdlXCIsIFwiMS4xXCIpLCBzLm5zID0gKFwicGZcIiArIG5ldyBEYXRlKCkuZ2V0VGltZSgpKS5zdWJzdHIoMCwgOSksIHMuc3VwU3Jjc2V0ID0gXCJzcmNzZXRcIiBpbiB2LCBzLnN1cFNpemVzID0gXCJzaXplc1wiIGluIHYsIHMuc3VwUGljdHVyZSA9ICEhYS5IVE1MUGljdHVyZUVsZW1lbnQsIHMuc3VwU3Jjc2V0ICYmIHMuc3VwUGljdHVyZSAmJiAhcy5zdXBTaXplcyAmJiAhZnVuY3Rpb24gKGEpIHtcbiAgICB2LnNyY3NldCA9IFwiZGF0YTosYVwiLCBhLnNyYyA9IFwiZGF0YTosYVwiLCBzLnN1cFNyY3NldCA9IHYuY29tcGxldGUgPT09IGEuY29tcGxldGUsIHMuc3VwUGljdHVyZSA9IHMuc3VwU3Jjc2V0ICYmIHMuc3VwUGljdHVyZTtcbiAgfShiLmNyZWF0ZUVsZW1lbnQoXCJpbWdcIikpLCBzLnN1cFNyY3NldCAmJiAhcy5zdXBTaXplcyA/ICFmdW5jdGlvbiAoKSB7XG4gICAgdmFyIGEgPSBcImRhdGE6aW1hZ2UvZ2lmO2Jhc2U2NCxSMGxHT0RsaEFnQUJBUEFBQVAvLy93QUFBQ0g1QkFBQUFBQUFMQUFBQUFBQ0FBRUFBQUlDQkFvQU93PT1cIixcbiAgICAgIGMgPSBcImRhdGE6aW1hZ2UvZ2lmO2Jhc2U2NCxSMGxHT0RsaEFRQUJBQUFBQUNINUJBRUtBQUVBTEFBQUFBQUJBQUVBQUFJQ1RBRUFPdz09XCIsXG4gICAgICBkID0gYi5jcmVhdGVFbGVtZW50KFwiaW1nXCIpLFxuICAgICAgZSA9IGZ1bmN0aW9uIGUoKSB7XG4gICAgICAgIHZhciBhID0gZC53aWR0aDtcbiAgICAgICAgMiA9PT0gYSAmJiAocy5zdXBTaXplcyA9ICEwKSwgcSA9IHMuc3VwU3Jjc2V0ICYmICFzLnN1cFNpemVzLCB0ID0gITAsIHNldFRpbWVvdXQoYmEpO1xuICAgICAgfTtcbiAgICBkLm9ubG9hZCA9IGUsIGQub25lcnJvciA9IGUsIGQuc2V0QXR0cmlidXRlKFwic2l6ZXNcIiwgXCI5cHhcIiksIGQuc3Jjc2V0ID0gYyArIFwiIDF3LFwiICsgYSArIFwiIDl3XCIsIGQuc3JjID0gYztcbiAgfSgpIDogdCA9ICEwLCBzLnNlbFNob3J0ID0gXCJwaWN0dXJlPmltZyxpbWdbc3Jjc2V0XVwiLCBzLnNlbCA9IHMuc2VsU2hvcnQsIHMuY2ZnID0gQiwgcy5EUFIgPSBQIHx8IDEsIHMudSA9IFEsIHMudHlwZXMgPSBBLCBzLnNldFNpemUgPSB1LCBzLm1ha2VVcmwgPSAkKGZ1bmN0aW9uIChhKSB7XG4gICAgcmV0dXJuIFIuaHJlZiA9IGEsIFIuaHJlZjtcbiAgfSksIHMucXNhID0gZnVuY3Rpb24gKGEsIGIpIHtcbiAgICByZXR1cm4gXCJxdWVyeVNlbGVjdG9yXCIgaW4gYSA/IGEucXVlcnlTZWxlY3RvckFsbChiKSA6IFtdO1xuICB9LCBzLm1hdGNoZXNNZWRpYSA9IGZ1bmN0aW9uICgpIHtcbiAgICByZXR1cm4gYS5tYXRjaE1lZGlhICYmIChtYXRjaE1lZGlhKFwiKG1pbi13aWR0aDogMC4xZW0pXCIpIHx8IHt9KS5tYXRjaGVzID8gcy5tYXRjaGVzTWVkaWEgPSBmdW5jdGlvbiAoYSkge1xuICAgICAgcmV0dXJuICFhIHx8IG1hdGNoTWVkaWEoYSkubWF0Y2hlcztcbiAgICB9IDogcy5tYXRjaGVzTWVkaWEgPSBzLm1NUSwgcy5tYXRjaGVzTWVkaWEuYXBwbHkodGhpcywgYXJndW1lbnRzKTtcbiAgfSwgcy5tTVEgPSBmdW5jdGlvbiAoYSkge1xuICAgIHJldHVybiBhID8gXyhhKSA6ICEwO1xuICB9LCBzLmNhbGNMZW5ndGggPSBmdW5jdGlvbiAoYSkge1xuICAgIHZhciBiID0gXyhhLCAhMCkgfHwgITE7XG4gICAgcmV0dXJuIDAgPiBiICYmIChiID0gITEpLCBiO1xuICB9LCBzLnN1cHBvcnRzVHlwZSA9IGZ1bmN0aW9uIChhKSB7XG4gICAgcmV0dXJuIGEgPyBBW2FdIDogITA7XG4gIH0sIHMucGFyc2VTaXplID0gJChmdW5jdGlvbiAoYSkge1xuICAgIHZhciBiID0gKGEgfHwgXCJcIikubWF0Y2goSSk7XG4gICAgcmV0dXJuIHtcbiAgICAgIG1lZGlhOiBiICYmIGJbMV0sXG4gICAgICBsZW5ndGg6IGIgJiYgYlsyXVxuICAgIH07XG4gIH0pLCBzLnBhcnNlU2V0ID0gZnVuY3Rpb24gKGEpIHtcbiAgICByZXR1cm4gYS5jYW5kcyB8fCAoYS5jYW5kcyA9IG0oYS5zcmNzZXQsIGEpKSwgYS5jYW5kcztcbiAgfSwgcy5nZXRFbVZhbHVlID0gZnVuY3Rpb24gKCkge1xuICAgIHZhciBhO1xuICAgIGlmICghcCAmJiAoYSA9IGIuYm9keSkpIHtcbiAgICAgIHZhciBjID0gYi5jcmVhdGVFbGVtZW50KFwiZGl2XCIpLFxuICAgICAgICBkID0gei5zdHlsZS5jc3NUZXh0LFxuICAgICAgICBlID0gYS5zdHlsZS5jc3NUZXh0O1xuICAgICAgYy5zdHlsZS5jc3NUZXh0ID0gSywgei5zdHlsZS5jc3NUZXh0ID0gTCwgYS5zdHlsZS5jc3NUZXh0ID0gTCwgYS5hcHBlbmRDaGlsZChjKSwgcCA9IGMub2Zmc2V0V2lkdGgsIGEucmVtb3ZlQ2hpbGQoYyksIHAgPSBwYXJzZUZsb2F0KHAsIDEwKSwgei5zdHlsZS5jc3NUZXh0ID0gZCwgYS5zdHlsZS5jc3NUZXh0ID0gZTtcbiAgICB9XG4gICAgcmV0dXJuIHAgfHwgMTY7XG4gIH0sIHMuY2FsY0xpc3RMZW5ndGggPSBmdW5jdGlvbiAoYSkge1xuICAgIGlmICghKGEgaW4gTykgfHwgQi51VCkge1xuICAgICAgdmFyIGIgPSBzLmNhbGNMZW5ndGgobihhKSk7XG4gICAgICBPW2FdID0gYiA/IGIgOiBRLndpZHRoO1xuICAgIH1cbiAgICByZXR1cm4gT1thXTtcbiAgfSwgcy5zZXRSZXMgPSBmdW5jdGlvbiAoYSkge1xuICAgIHZhciBiO1xuICAgIGlmIChhKSB7XG4gICAgICBiID0gcy5wYXJzZVNldChhKTtcbiAgICAgIGZvciAodmFyIGMgPSAwLCBkID0gYi5sZW5ndGg7IGQgPiBjOyBjKyspIGFhKGJbY10sIGEuc2l6ZXMpO1xuICAgIH1cbiAgICByZXR1cm4gYjtcbiAgfSwgcy5zZXRSZXMucmVzID0gYWEsIHMuYXBwbHlTZXRDYW5kaWRhdGUgPSBmdW5jdGlvbiAoYSwgYikge1xuICAgIGlmIChhLmxlbmd0aCkge1xuICAgICAgdmFyIGMsXG4gICAgICAgIGQsXG4gICAgICAgIGUsXG4gICAgICAgIGYsXG4gICAgICAgIGgsXG4gICAgICAgIGssXG4gICAgICAgIGwsXG4gICAgICAgIG0sXG4gICAgICAgIG4sXG4gICAgICAgIG8gPSBiW3MubnNdLFxuICAgICAgICBwID0gcy5EUFI7XG4gICAgICBpZiAoayA9IG8uY3VyU3JjIHx8IGJbR10sIGwgPSBvLmN1ckNhbiB8fCBqKGIsIGssIGFbMF0uc2V0KSwgbCAmJiBsLnNldCA9PT0gYVswXS5zZXQgJiYgKG4gPSBGICYmICFiLmNvbXBsZXRlICYmIGwucmVzIC0gLjEgPiBwLCBuIHx8IChsLmNhY2hlZCA9ICEwLCBsLnJlcyA+PSBwICYmIChoID0gbCkpKSwgIWgpIGZvciAoYS5zb3J0KGkpLCBmID0gYS5sZW5ndGgsIGggPSBhW2YgLSAxXSwgZCA9IDA7IGYgPiBkOyBkKyspIGlmIChjID0gYVtkXSwgYy5yZXMgPj0gcCkge1xuICAgICAgICBlID0gZCAtIDEsIGggPSBhW2VdICYmIChuIHx8IGsgIT09IHMubWFrZVVybChjLnVybCkpICYmIGcoYVtlXS5yZXMsIGMucmVzLCBwLCBhW2VdLmNhY2hlZCkgPyBhW2VdIDogYztcbiAgICAgICAgYnJlYWs7XG4gICAgICB9XG4gICAgICBoICYmIChtID0gcy5tYWtlVXJsKGgudXJsKSwgby5jdXJTcmMgPSBtLCBvLmN1ckNhbiA9IGgsIG0gIT09IGsgJiYgcy5zZXRTcmMoYiwgaCksIHMuc2V0U2l6ZShiKSk7XG4gICAgfVxuICB9LCBzLnNldFNyYyA9IGZ1bmN0aW9uIChhLCBiKSB7XG4gICAgdmFyIGM7XG4gICAgYS5zcmMgPSBiLnVybCwgXCJpbWFnZS9zdmcreG1sXCIgPT09IGIuc2V0LnR5cGUgJiYgKGMgPSBhLnN0eWxlLndpZHRoLCBhLnN0eWxlLndpZHRoID0gYS5vZmZzZXRXaWR0aCArIDEgKyBcInB4XCIsIGEub2Zmc2V0V2lkdGggKyAxICYmIChhLnN0eWxlLndpZHRoID0gYykpO1xuICB9LCBzLmdldFNldCA9IGZ1bmN0aW9uIChhKSB7XG4gICAgdmFyIGIsXG4gICAgICBjLFxuICAgICAgZCxcbiAgICAgIGUgPSAhMSxcbiAgICAgIGYgPSBhW3MubnNdLnNldHM7XG4gICAgZm9yIChiID0gMDsgYiA8IGYubGVuZ3RoICYmICFlOyBiKyspIGlmIChjID0gZltiXSwgYy5zcmNzZXQgJiYgcy5tYXRjaGVzTWVkaWEoYy5tZWRpYSkgJiYgKGQgPSBzLnN1cHBvcnRzVHlwZShjLnR5cGUpKSkge1xuICAgICAgXCJwZW5kaW5nXCIgPT09IGQgJiYgKGMgPSBkKSwgZSA9IGM7XG4gICAgICBicmVhaztcbiAgICB9XG4gICAgcmV0dXJuIGU7XG4gIH0sIHMucGFyc2VTZXRzID0gZnVuY3Rpb24gKGEsIGIsIGQpIHtcbiAgICB2YXIgZSxcbiAgICAgIGYsXG4gICAgICBnLFxuICAgICAgaCxcbiAgICAgIGkgPSBiICYmIFwiUElDVFVSRVwiID09PSBiLm5vZGVOYW1lLnRvVXBwZXJDYXNlKCksXG4gICAgICBqID0gYVtzLm5zXTtcbiAgICAoai5zcmMgPT09IGMgfHwgZC5zcmMpICYmIChqLnNyYyA9IHcuY2FsbChhLCBcInNyY1wiKSwgai5zcmMgPyB4LmNhbGwoYSwgQywgai5zcmMpIDogeS5jYWxsKGEsIEMpKSwgKGouc3Jjc2V0ID09PSBjIHx8IGQuc3Jjc2V0IHx8ICFzLnN1cFNyY3NldCB8fCBhLnNyY3NldCkgJiYgKGUgPSB3LmNhbGwoYSwgXCJzcmNzZXRcIiksIGouc3Jjc2V0ID0gZSwgaCA9ICEwKSwgai5zZXRzID0gW10sIGkgJiYgKGoucGljID0gITAsIGwoYiwgai5zZXRzKSksIGouc3Jjc2V0ID8gKGYgPSB7XG4gICAgICBzcmNzZXQ6IGouc3Jjc2V0LFxuICAgICAgc2l6ZXM6IHcuY2FsbChhLCBcInNpemVzXCIpXG4gICAgfSwgai5zZXRzLnB1c2goZiksIGcgPSAocSB8fCBqLnNyYykgJiYgSC50ZXN0KGouc3Jjc2V0IHx8IFwiXCIpLCBnIHx8ICFqLnNyYyB8fCBrKGouc3JjLCBmKSB8fCBmLmhhczF4IHx8IChmLnNyY3NldCArPSBcIiwgXCIgKyBqLnNyYywgZi5jYW5kcy5wdXNoKHtcbiAgICAgIHVybDogai5zcmMsXG4gICAgICBkOiAxLFxuICAgICAgc2V0OiBmXG4gICAgfSkpKSA6IGouc3JjICYmIGouc2V0cy5wdXNoKHtcbiAgICAgIHNyY3NldDogai5zcmMsXG4gICAgICBzaXplczogbnVsbFxuICAgIH0pLCBqLmN1ckNhbiA9IG51bGwsIGouY3VyU3JjID0gYywgai5zdXBwb3J0ZWQgPSAhKGkgfHwgZiAmJiAhcy5zdXBTcmNzZXQgfHwgZyAmJiAhcy5zdXBTaXplcyksIGggJiYgcy5zdXBTcmNzZXQgJiYgIWouc3VwcG9ydGVkICYmIChlID8gKHguY2FsbChhLCBELCBlKSwgYS5zcmNzZXQgPSBcIlwiKSA6IHkuY2FsbChhLCBEKSksIGouc3VwcG9ydGVkICYmICFqLnNyY3NldCAmJiAoIWouc3JjICYmIGEuc3JjIHx8IGEuc3JjICE9PSBzLm1ha2VVcmwoai5zcmMpKSAmJiAobnVsbCA9PT0gai5zcmMgPyBhLnJlbW92ZUF0dHJpYnV0ZShcInNyY1wiKSA6IGEuc3JjID0gai5zcmMpLCBqLnBhcnNlZCA9ICEwO1xuICB9LCBzLmZpbGxJbWcgPSBmdW5jdGlvbiAoYSwgYikge1xuICAgIHZhciBjLFxuICAgICAgZCA9IGIucmVzZWxlY3QgfHwgYi5yZWV2YWx1YXRlO1xuICAgIGFbcy5uc10gfHwgKGFbcy5uc10gPSB7fSksIGMgPSBhW3MubnNdLCAoZCB8fCBjLmV2YWxlZCAhPT0gcikgJiYgKCghYy5wYXJzZWQgfHwgYi5yZWV2YWx1YXRlKSAmJiBzLnBhcnNlU2V0cyhhLCBhLnBhcmVudE5vZGUsIGIpLCBjLnN1cHBvcnRlZCA/IGMuZXZhbGVkID0gciA6IGgoYSkpO1xuICB9LCBzLnNldHVwUnVuID0gZnVuY3Rpb24gKCkge1xuICAgICghUyB8fCBNIHx8IFAgIT09IGEuZGV2aWNlUGl4ZWxSYXRpbykgJiYgZigpO1xuICB9LCBzLnN1cFBpY3R1cmUgPyAoYmEgPSB1LCBzLmZpbGxJbWcgPSB1KSA6ICFmdW5jdGlvbiAoKSB7XG4gICAgdmFyIGMsXG4gICAgICBkID0gYS5hdHRhY2hFdmVudCA/IC9kJHxeYy8gOiAvZCR8XmN8XmkvLFxuICAgICAgZSA9IGZ1bmN0aW9uIGUoKSB7XG4gICAgICAgIHZhciBhID0gYi5yZWFkeVN0YXRlIHx8IFwiXCI7XG4gICAgICAgIGYgPSBzZXRUaW1lb3V0KGUsIFwibG9hZGluZ1wiID09PSBhID8gMjAwIDogOTk5KSwgYi5ib2R5ICYmIChzLmZpbGxJbWdzKCksIGMgPSBjIHx8IGQudGVzdChhKSwgYyAmJiBjbGVhclRpbWVvdXQoZikpO1xuICAgICAgfSxcbiAgICAgIGYgPSBzZXRUaW1lb3V0KGUsIGIuYm9keSA/IDkgOiA5OSksXG4gICAgICBnID0gZnVuY3Rpb24gZyhhLCBiKSB7XG4gICAgICAgIHZhciBjLFxuICAgICAgICAgIGQsXG4gICAgICAgICAgZSA9IGZ1bmN0aW9uIGUoKSB7XG4gICAgICAgICAgICB2YXIgZiA9IG5ldyBEYXRlKCkgLSBkO1xuICAgICAgICAgICAgYiA+IGYgPyBjID0gc2V0VGltZW91dChlLCBiIC0gZikgOiAoYyA9IG51bGwsIGEoKSk7XG4gICAgICAgICAgfTtcbiAgICAgICAgcmV0dXJuIGZ1bmN0aW9uICgpIHtcbiAgICAgICAgICBkID0gbmV3IERhdGUoKSwgYyB8fCAoYyA9IHNldFRpbWVvdXQoZSwgYikpO1xuICAgICAgICB9O1xuICAgICAgfSxcbiAgICAgIGggPSB6LmNsaWVudEhlaWdodCxcbiAgICAgIGkgPSBmdW5jdGlvbiBpKCkge1xuICAgICAgICBNID0gTWF0aC5tYXgoYS5pbm5lcldpZHRoIHx8IDAsIHouY2xpZW50V2lkdGgpICE9PSBRLndpZHRoIHx8IHouY2xpZW50SGVpZ2h0ICE9PSBoLCBoID0gei5jbGllbnRIZWlnaHQsIE0gJiYgcy5maWxsSW1ncygpO1xuICAgICAgfTtcbiAgICBaKGEsIFwicmVzaXplXCIsIGcoaSwgOTkpKSwgWihiLCBcInJlYWR5c3RhdGVjaGFuZ2VcIiwgZSk7XG4gIH0oKSwgcy5waWN0dXJlZmlsbCA9IGJhLCBzLmZpbGxJbWdzID0gYmEsIHMudGVhcmRvd25SdW4gPSB1LCBiYS5fID0gcywgYS5waWN0dXJlZmlsbENGRyA9IHtcbiAgICBwZjogcyxcbiAgICBwdXNoOiBmdW5jdGlvbiBwdXNoKGEpIHtcbiAgICAgIHZhciBiID0gYS5zaGlmdCgpO1xuICAgICAgXCJmdW5jdGlvblwiID09IHR5cGVvZiBzW2JdID8gc1tiXS5hcHBseShzLCBhKSA6IChCW2JdID0gYVswXSwgUyAmJiBzLmZpbGxJbWdzKHtcbiAgICAgICAgcmVzZWxlY3Q6ICEwXG4gICAgICB9KSk7XG4gICAgfVxuICB9O1xuICBmb3IgKDsgSiAmJiBKLmxlbmd0aDspIGEucGljdHVyZWZpbGxDRkcucHVzaChKLnNoaWZ0KCkpO1xuICBhLnBpY3R1cmVmaWxsID0gYmEsIFwib2JqZWN0XCIgPT0gKHR5cGVvZiBtb2R1bGUgPT09IFwidW5kZWZpbmVkXCIgPyBcInVuZGVmaW5lZFwiIDogX3R5cGVvZihtb2R1bGUpKSAmJiBcIm9iamVjdFwiID09IF90eXBlb2YobW9kdWxlLmV4cG9ydHMpID8gbW9kdWxlLmV4cG9ydHMgPSBiYSA6IFwiZnVuY3Rpb25cIiA9PSB0eXBlb2YgZGVmaW5lICYmIGRlZmluZS5hbWQgJiYgZGVmaW5lKFwicGljdHVyZWZpbGxcIiwgZnVuY3Rpb24gKCkge1xuICAgIHJldHVybiBiYTtcbiAgfSksIHMuc3VwUGljdHVyZSB8fCAoQVtcImltYWdlL3dlYnBcIl0gPSBlKFwiaW1hZ2Uvd2VicFwiLCBcImRhdGE6aW1hZ2Uvd2VicDtiYXNlNjQsVWtsR1Jrb0FBQUJYUlVKUVZsQTRXQW9BQUFBUUFBQUFBQUFBQUFBQVFVeFFTQXdBQUFBQkJ4QVIvUTlFUlA4REFBQldVRGdnR0FBQUFEQUJBSjBCS2dFQUFRQURBRFFscEFBRGNBRCsrLzFRQUE9PVwiKSk7XG59KHdpbmRvdywgZG9jdW1lbnQpOyIsIlwidXNlIHN0cmljdFwiO1xuXG4vKipcbiAqIEdsb2JhbCB2YXJpYWJsZXMgYW5kIG9iamVjdHNcbiAqL1xuXG52YXIgaHRtbCA9IGRvY3VtZW50LmdldEVsZW1lbnRzQnlUYWdOYW1lKCdodG1sJylbMF07XG52YXIgYm9keSA9IGRvY3VtZW50LmJvZHk7XG5cbi8qKlxuICogQnJlYWtwb2ludHNcbiAqXG4gKiBAdHlwZSAgICAge09iamVjdH1cbiAqL1xudmFyIGJyZWFrcG9pbnRzID0ge1xuICBtb2JpbGU6IDYwMCxcbiAgdGFibGV0OiA3NjAsXG4gIGxhcmdlOiA4NjAsXG4gIGRlc2t0b3A6IDEwMjBcbn07XG5cbi8qKlxuICogU2l0ZSBzZWN0aW9uc1xuICpcbiAqIEB0eXBlICAgICB7T2JqZWN0fVxuICovXG52YXIgc2l0ZSA9IHtcbiAgc2l0ZTogZG9jdW1lbnQucXVlcnlTZWxlY3RvcignLnNpdGUnKSxcbiAgaGVhZGVyOiBkb2N1bWVudC5xdWVyeVNlbGVjdG9yKCcuc2l0ZS1oZWFkZXInKSxcbiAgbWFpbjogZG9jdW1lbnQucXVlcnlTZWxlY3RvcignLnNpdGUtbWFpbicpLFxuICBmb290ZXI6IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJy5zaXRlLWZvb3RlcicpXG59O1xuXG4vKipcbiAqIE1lbnUgdG9nZ2xlXG4gKlxuICogQHR5cGUgICAgIHtPYmplY3R9XG4gKiBAcHJvcGVydHkge0hUTUxFbGVtZW50fSB0b2dnbGUgICAgIC0gTWVudSBidXR0b25cbiAqIEBwcm9wZXJ0eSB7SFRNTEVsZW1lbnR9IG5hdmlnYXRpb24gLSBNZW51IGNvbnRhaW5lclxuICovXG52YXIgbWVudSA9IHtcbiAgdG9nZ2xlOiBkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsKCcuanMtbWVudS10b2dnbGUnKSxcbiAgbmF2aWdhdGlvbjogZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2pzLW1lbnUnKSxcbiAgdGV4dDogZG9jdW1lbnQucXVlcnlTZWxlY3RvcignLmpzLW1lbnUtdG9nZ2xlIC5idXR0b25fX3RleHQnKVxufTtcblxuLyoqXG4gKiBTZWFyY2ggdG9nZ2xlXG4gKlxuICogQHR5cGUgICAgIHtPYmplY3R9XG4gKiBAcHJvcGVydHkge0hUTUxFbGVtZW50fSB0b2dnbGUgICAgIC0gU2VhcmNoIGJ1dHRvblxuICogQHByb3BlcnR5IHtIVE1MRWxlbWVudH0gbmF2aWdhdGlvbiAtIFNlYXJjaCBjb250YWluZXJcbiAqL1xudmFyIHNlYXJjaCA9IHtcbiAgdG9nZ2xlOiBkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsKCcuanMtc2VhcmNoLXRvZ2dsZScpWzBdLFxuICBjbG9zZTogZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2pzLXNlYXJjaC10b2dnbGUtaW5uZXInKSxcbiAgbmF2aWdhdGlvbjogZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2pzLXNlYXJjaCcpLFxuICB0ZXh0OiBkb2N1bWVudC5xdWVyeVNlbGVjdG9yKCcuanMtc2VhcmNoLXRvZ2dsZSAuYnV0dG9uX190ZXh0Jylcbn07XG5cbi8qKlxuICogUGFnZXMtaW4gdG9nZ2xlXG4gKlxuICogQHR5cGUgICAgIHtPYmplY3R9XG4gKiBAcHJvcGVydHkge0hUTUxFbGVtZW50fSB0b2dnbGUgICAgIC0gUGFnZXMgaW4gYnV0dG9uXG4gKiBAcHJvcGVydHkge0hUTUxFbGVtZW50fSBuYXZpZ2F0aW9uIC0gUGFnZXMgaW4gbGlzdFxuICovXG52YXIgcGFnZXNJbiA9IHtcbiAgdG9nZ2xlOiBkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsKCcuanMtcGFnZXMtaW4tdG9nZ2xlJyksXG4gIG5hdmlnYXRpb246IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdwYWdlcy1pbi1saXN0Jylcbn07XG5cbi8qKlxuICogQWxsIGhlYWRlciB0b2dnbGVzXG4gKlxuICogQHByb3BlcnR5IHtIVE1MRWxlbWVudH0gdG9nZ2xlICAgICAtIFRvZ2dsZSBidXR0b25zXG4gKi9cbnZhciBoZWFkZXJUb2dnbGVzID0gc2l0ZS5oZWFkZXIucXVlcnlTZWxlY3RvckFsbCgnLmpzLXRvZ2dsZScpO1xuXG4vKipcbiAqIFZpZXdwb3J0IHdpZHRoc1xuICpcbiAqIEB0eXBlICAgICB7T2JqZWN0fVxuICovXG52YXIgdmlld3BvcnRzID0ge1xuICB3aWR0aDogdmVyZ2Uudmlld3BvcnRXKCksXG4gIGhlaWdodDogdmVyZ2Uudmlld3BvcnRIKClcbn07XG5cbi8qKlxuICogaU9TRGV2aWNlXG4gKlxuICogQHR5cGUgICAgIHtCb29sZWFufVxuICovXG52YXIgaU9TRGV2aWNlID0gISFuYXZpZ2F0b3IucGxhdGZvcm0ubWF0Y2goL2lQaG9uZXxpUG9kfGlQYWQvKTtcblxuLyoqXG4gKiBFbWJlZGRlZCBNYXBzXG4gKlxuICovXG52YXIgbWFwID0gbnVsbDtcbnZhciBlbWJlZGRlZE1hcHMgPSBzaXRlLm1haW4ucXVlcnlTZWxlY3RvckFsbCgnLm1hcCcpO1xudmFyIHNraXBFbWJlZGRlZE1hcHNGb3J3YXJkcyA9IHNpdGUubWFpbi5xdWVyeVNlbGVjdG9yQWxsKCcuanMtbWFwLXNraXAtZm9yd2FyZHMnKTtcbnZhciBza2lwRW1iZWRkZWRNYXBzQmFja3dhcmRzID0gc2l0ZS5tYWluLnF1ZXJ5U2VsZWN0b3JBbGwoJy5qcy1tYXAtc2tpcC1iYWNrd2FyZHMnKTtcblxuLyoqXG4gKiBqUXVlcnlcbiAqL1xudmFyICRzaXRlTWFpbiA9ICQoc2l0ZS5tYWluKTtcbnZhciAkZm9ybXMgPSAkc2l0ZU1haW4uZmluZCgnLmZvcm0nKTtcbnZhciAkYm9keSA9ICQoYm9keSk7XG52YXIgJGh0bWwgPSAkKGh0bWwpO1xudmFyICRuYXZpZ2F0aW9uID0gJChtZW51Lm5hdmlnYXRpb24pOyIsIlwidXNlIHN0cmljdFwiO1xuXG5mdW5jdGlvbiBkZWJvdW5jZShmdW5jLCB3YWl0LCBpbW1lZGlhdGUpIHtcbiAgJ3VzZSBzdHJpY3QnO1xuXG4gIHZhciB0aW1lb3V0O1xuICByZXR1cm4gZnVuY3Rpb24gKCkge1xuICAgIHZhciBjb250ZXh0ID0gdGhpcyxcbiAgICAgIGFyZ3MgPSBhcmd1bWVudHM7XG4gICAgdmFyIGxhdGVyID0gZnVuY3Rpb24gbGF0ZXIoKSB7XG4gICAgICB0aW1lb3V0ID0gbnVsbDtcbiAgICAgIGlmICghaW1tZWRpYXRlKSBmdW5jLmFwcGx5KGNvbnRleHQsIGFyZ3MpO1xuICAgIH07XG4gICAgdmFyIGNhbGxOb3cgPSBpbW1lZGlhdGUgJiYgIXRpbWVvdXQ7XG4gICAgY2xlYXJUaW1lb3V0KHRpbWVvdXQpO1xuICAgIHRpbWVvdXQgPSBzZXRUaW1lb3V0KGxhdGVyLCB3YWl0KTtcbiAgICBpZiAoY2FsbE5vdykgZnVuYy5hcHBseShjb250ZXh0LCBhcmdzKTtcbiAgfTtcbn1cbjsiLCJcInVzZSBzdHJpY3RcIjtcblxuLyoqXG4gKiBNb3JlIHBlcmZvcm1hbnQgZm9yRWFjaCBmdW5jdGlvblxuICpcbiAqIEBwYXJhbSB7QXJyYXl9ICAgIGFycmF5ICAgIC0gVGhlIGFycmF5IC8gbm9kZSBsaXN0XG4gKiBAcGFyYW0ge0Z1bmN0aW9ufSBjYWxsYmFjayAtIFRoZSBjYWxsYmFja1xuICovXG5mdW5jdGlvbiBmb3JFYWNoKGFycmF5LCBjYWxsYmFjaywgc2NvcGUpIHtcbiAgZm9yICh2YXIgaSA9IDA7IGkgPCBhcnJheS5sZW5ndGg7IGkrKykge1xuICAgIGNhbGxiYWNrLmNhbGwoc2NvcGUsIGksIGFycmF5W2ldKTsgLy8gcGFzc2VzIGJhY2sgc3R1ZmYgd2UgbmVlZFxuICB9XG59XG5cbjtcblxuLyoqXG4gKiBDYWxjdWxhdGVzIHRoZSBoZWlnaHQgb2YgYSBnaXZlbiBlbGVtZW50LlxuICpcbiAqIEBwYXJhbSB7SFRNTEVsZW1lbnR9IGVsZW0gLSBUaGUgZWxlbWVudFxuICpcbiAqIEByZXR1cm4ge3N0cmluZ30gVGhlIGhlaWdodCBpbiBweC5cbiAqL1xuZnVuY3Rpb24gZ2V0SGVpZ2h0KGVsZW0pIHtcbiAgaWYgKCFlbGVtKSByZXR1cm47XG4gIHZhciBlbGVtSGVpZ2h0ID0gZWxlbS5zY3JvbGxIZWlnaHQgKyAncHgnO1xuICByZXR1cm4gZWxlbUhlaWdodDtcbn1cbjtcblxuLyoqXG4gKiBTZXQgYSBtaW4taGVpZ2h0IG9uIHBhZ2VzIHdpdGggbWluaW1hbCBjb250ZW50XG4gKlxuICogMTAwdmggZG9lc24ndCBhY2NvdW50IGZvciB0aGUgYnJvd3NlciBjb250cm9scyBvbiBzb21lIGRldmljZXMuXG4gKiBTbyB3ZSBuZWVkIHRvIG1lYXN1cmUgbWluLWhlaWdodCB1c2luZyBqYXZhc2NyaXB0LlxuICpcbiAqL1xudmFyIHNldFNpdGVNaW5IZWlnaHQgPSBkZWJvdW5jZShmdW5jdGlvbiAoKSB7XG4gIHZhciAkc2l0ZSA9ICQoc2l0ZS5zaXRlKSxcbiAgICAkc2l0ZUhlaWdodCA9ICRzaXRlLmlubmVySGVpZ2h0KCksXG4gICAgbmV3TWluSGVpZ2h0ID0gJ2NhbGMoMTAwdmggLSAnICsgKCRzaXRlSGVpZ2h0IC0gdmlld3BvcnRzLmhlaWdodCkgKyAncHgpJztcbiAgaWYgKHZpZXdwb3J0cy5oZWlnaHQgPT09ICRzaXRlSGVpZ2h0KSByZXR1cm47XG4gICRzaXRlLmNzcyh7XG4gICAgJ21pbi1oZWlnaHQnOiBuZXdNaW5IZWlnaHRcbiAgfSk7XG5cbiAgLy8gQWZ0ZXIgdGhlIGNhbGN1bGF0aW9uIGhhcyBiZWVuIG1hZGUsIHJlbW92ZSB0aGUgaW5saW5lIGNhbGMgc3R5bGUgSUYgdGhlIHNpdGUgY29udGVudCBpcyBzdGlsbCBsYXJnZXIgdGhhbiB0aGUgdmlld3BvcnQuXG4gICRzaXRlSGVpZ2h0ID0gJHNpdGUuaW5uZXJIZWlnaHQoKTtcbiAgaWYgKCRzaXRlSGVpZ2h0ID4gdmlld3BvcnRzLmhlaWdodCkge1xuICAgICRzaXRlLmNzcyh7XG4gICAgICAnbWluLWhlaWdodCc6ICcnXG4gICAgfSk7XG4gIH1cbn0sIDMwKTtcblxuLyoqXG4gKiBTY3JvbGwgTG9ja1xuICpcbiAqIFRoaXMgZnVuY3Rpb24gaXMgYXBwbGllZCB0byBsb2NrIHRoZSB3aW5kb3cgc2Nyb2xsaW5nLlxuICogVGhpcyBzaG91bGQgYmUgYXBwbGllZCB3aGVuIHNob3dpbmcgcG9wdXBzIGFuZCBmdWxsIGhlaWdodCBtb2RlbHMgdG8gYWxsb3cgdGhlIHVzZXIgdG8gc2Nyb2xsIHRoZSB0b3AgbGF5ZXIuXG4gKlxuICogQ2FsbCB1c2luZyBzY3JvbGxMb2NrKCkgdG8gbG9jayBhbmQgc2Nyb2xsTG9jayhmYWxzZSkgdG8gdW5sb2NrO1xuICpcbiAqL1xuZnVuY3Rpb24gc2Nyb2xsTG9jaygpIHtcbiAgdmFyIGxvY2tpbmdTY3JvbGwgPSBhcmd1bWVudHMubGVuZ3RoID4gMCAmJiBhcmd1bWVudHNbMF0gIT09IHVuZGVmaW5lZCA/IGFyZ3VtZW50c1swXSA6IHRydWU7XG4gIGlmICghJChzaXRlLnNpdGUpLmxlbmd0aCkgcmV0dXJuO1xuICBpZiAobG9ja2luZ1Njcm9sbCA9PSB0cnVlKSB7XG4gICAgJChzaXRlLnNpdGUpLmNzcygndG9wJywgLSQod2luZG93KS5zY3JvbGxUb3AoKSk7XG4gICAgJGh0bWwuYXR0cignZGF0YS1zY3JvbGwtbG9jaycsICd0cnVlJyk7XG4gIH0gZWxzZSB7XG4gICAgaWYgKCEkaHRtbC5hdHRyKCdkYXRhLXNjcm9sbC1sb2NrJykubGVuZ3RoKSByZXR1cm47XG4gICAgdmFyIHJlc2V0U2Nyb2xsID0gcGFyc2VJbnQoJChzaXRlLnNpdGUpLmNzcygndG9wJykpICogLTE7XG4gICAgJGh0bWwucmVtb3ZlQXR0cignZGF0YS1zY3JvbGwtbG9jaycpO1xuICAgICQoc2l0ZS5zaXRlKS5jc3MoJ3RvcCcsICdhdXRvJyk7XG4gICAgJCgnaHRtbCwgYm9keScpLmFuaW1hdGUoe1xuICAgICAgc2Nyb2xsVG9wOiByZXNldFNjcm9sbFxuICAgIH0sIDApO1xuICB9XG59XG47XG5cbi8qKlxuICogU2Nyb2xscyB0byBlbGVtZW50LlxuICpcbiAqIEltbWVkaWF0ZWx5IGludm9rZWQgZnVuY3Rpb24gZXhwcmVzc2lvblxuICpcbiAqIEFwcGx5IGRhdGEgYXR0cmlidXRlICdkYXRhLXNjcm9sbC10bycgdG8gYW4gZWxlbWVudCBidXR0b24gd2l0aCBhbiBJRCBvZlxuICogdGhlIHNlbGVjdG9yIHlvdSB3YW50IHRvIHNjcm9sbCB0by5cbiAqXG4gKiBVc2VzIGpRdWVyeSBzZWxlY3RvcnMgYXMgJ2FuaW1hdGUnIGlzbid0IHdpZGVseVxuICogc3VwcG9ydGVkIHdpdGggdmFuaWxsYSBKUy5cbiAqL1xuKGZ1bmN0aW9uICgpIHtcbiAgJCgnW2RhdGEtc2Nyb2xsLXRvXScpLm9uKCdjbGljaycsIGZ1bmN0aW9uIChldmVudCkge1xuICAgIHZhciAkdGhpcyA9ICQodGhpcyksXG4gICAgICB0YXJnZXREYXRhID0gJHRoaXMuYXR0cignZGF0YS1zY3JvbGwtdG8nKSxcbiAgICAgICR0YXJnZXQgPSAkKHRhcmdldERhdGEpO1xuICAgIGlmICgkdGFyZ2V0Lm9mZnNldCgpID09PSB1bmRlZmluZWQpIHJldHVybjtcbiAgICAkKCdodG1sLCBib2R5JykuYW5pbWF0ZSh7XG4gICAgICBzY3JvbGxUb3A6ICR0YXJnZXQub2Zmc2V0KCkudG9wXG4gICAgfSwgNTAwKTtcbiAgfSk7XG59KSgpO1xuXG4vKipcbiAqIFJlc2V0cyB0aGUgdGFiYmluZyBmb2N1c1xuICpcbiAqIEltbWVkaWF0ZWx5IGludm9rZWQgZnVuY3Rpb24gZXhwcmVzc2lvblxuICpcbiAqIEFwcGx5IGRhdGEgYXR0cmlidXRlIHRvIGEgaGlkZGVuIGJ1dHRvbiB3aXRoIGFuIElEIG9mXG4gKiB0aGUgc2VsZWN0b3IgeW91IHdhbnQgdG8gZm9jdXMgdG8uXG4gKi9cbihmdW5jdGlvbiAoKSB7XG4gICQoJ1tkYXRhLWZvY3VzXScpLm9uKCdmb2N1cycsIGZ1bmN0aW9uICgpIHtcbiAgICB2YXIgaWQgPSAkKHRoaXMpLmF0dHIoJ2RhdGEtZm9jdXMnKTtcbiAgICAkKCcjJyArIGlkKS5mb2N1cygpO1xuICB9KTtcbn0pKCk7XG5cbi8qXG4gKiBNYXRjaCBoZWlnaHQgdXNpbmcgZGF0YSBhdHRyaWJ1dGVcbiAqXG4gKiA8dWwgY2xhc3M9XCJsaXN0XCIgZGF0YS1tYXRjaEhlaWdodD1cIi5saXN0X19pdGVtXCI+XG4gKiAgICAgIDxsaSBjbGFzcz1cImxpc3RfX2l0ZW1cIj5cbiAqICAgICAgPC9saT5cbiAqIDwvdWw+XG4gKi9cbihmdW5jdGlvbiAoKSB7XG4gICQoJ1tkYXRhLW1hdGNoSGVpZ2h0XScpLmVhY2goZnVuY3Rpb24gKCkge1xuICAgIHZhciAkdGhpcyA9ICQodGhpcyk7XG4gICAgdmFyIG1hdGNoSGVpZ2h0VGFyZ2V0ID0gJHRoaXMuYXR0cignZGF0YS1tYXRjaEhlaWdodCcpO1xuICAgICR0aGlzLmZpbmQobWF0Y2hIZWlnaHRUYXJnZXQpLm1hdGNoSGVpZ2h0KCk7XG4gIH0pO1xuICAkKCdbZGF0YS1tYXRjaEhlaWdodC1wYXJlbnRdJykuZWFjaChmdW5jdGlvbiAoKSB7XG4gICAgdmFyICR0aGlzID0gJCh0aGlzKTtcbiAgICB2YXIgJG1hdGNoSGVpZ2h0UGFyZW50ID0gJHRoaXMuY2xvc2VzdCgkdGhpcy5hdHRyKCdkYXRhLW1hdGNoSGVpZ2h0LXBhcmVudCcpKTtcbiAgICB2YXIgJG1hdGNoSGVpZ2h0VGFyZ2V0T2JqID0gJG1hdGNoSGVpZ2h0UGFyZW50LmZpbmQoJHRoaXMuYXR0cignZGF0YS1tYXRjaEhlaWdodC13aXRoJykpO1xuICAgIGlmICghJG1hdGNoSGVpZ2h0VGFyZ2V0T2JqLmxlbmd0aCkge1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICAkdGhpcy5hZGQoJG1hdGNoSGVpZ2h0VGFyZ2V0T2JqKS5tYXRjaEhlaWdodCgpO1xuICB9KTtcbn0pKCk7IiwiXCJ1c2Ugc3RyaWN0XCI7XG5cbi8qXG4qICAgQ3VzdG9tIHZlcnNpb24gb2YgYTExeS10b2dnbGUgLSBodHRwczovL2dpdGh1Yi5jb20vZWRlbnNwaWVrZXJtYW5uL2ExMXktdG9nZ2xlXG4qXG4qICAgRnVsbCBkb2NzIGhlcmU6IGh0dHA6Ly9lZGVuc3BpZWtlcm1hbm4uZ2l0aHViLmlvL2ExMXktdG9nZ2xlL1xuKlxuKiAgIEV4YW1wbGUgdG8gd2F0Y2ggZm9yIGNhbGxiYWNrIGV2ZW50cywgZG8gdGhlIGZvbGxvd2luZzpcbiogICA8YnV0dG9uIGNsYXNzPVwiYnV0dG9uXCIgZGF0YS1hMTF5LXRvZ2dsZT1cInRhcmdldFwiIGRhdGEtYTExeS1jYWxsYmFjaz1cInRhcmdldENhbGxiYWNrXCI+PC9idXR0b24+XG4qXG4qICAgVG8gYXZvaWQgZHVwbGljYXRpb24gb2YgdGhlICdET01Db250ZW50TG9hZGVkJyBsaXN0ZW5lciwgaW5pdEExMXlUb2dnbGUoKSBpcyBub3cgY2FsbGVkIGZyb20gd2l0aGluIG1haW4uanNcbiogICBJZiB5b3UgZG8gbm90IHdhbnQgdG8gcmVpbml0aWFsaXNlIGV2ZXJ5dGhpbmcsIHlvdSBjYW4gcGFzcyBhIGNvbnRleHQgdG8gdGhlIGExMXlUb2dnbGUgZnVuY3Rpb24gd2hpY2ggd2lsbCBiZSB1c2VkIGFzIGEgcm9vdCBmb3IgLnF1ZXJ5U2VsZWN0b3JBbGwuXG4qICAgaS5lLiB3aW5kb3cuYTExeVRvZ2dsZShteUNvbnRhaW5lcik7XG4qXG4qICAgSW5pdGlhbGlzYXRpb24gZXZlbnQgbGlzdGVuZXI6XG4qXG4qICAgJCh3aW5kb3cpLm9uKCdhMTF5LXRvZ2dsZTp0YXJnZXRDYWxsYmFjaycsIGZ1bmN0aW9uKGV2ZW50KSB7XG4qICAgICBjb25zb2xlLmxvZygnYTExeS10b2dnbGUgY2FsbGJhY2sgbG9hZGVkJyk7XG4qICAgfSk7XG4qXG4qICAgSGlkZSBldmVudCBsaXN0ZW5lcjpcbipcbiogICAkKHdpbmRvdykub24oJ2ExMXktdG9nZ2xlLWhpZGU6dGFyZ2V0Q2FsbGJhY2snLCBmdW5jdGlvbihldmVudCkge1xuKiAgICAgY29uc29sZS5sb2coJ2ExMXktdG9nZ2xlIGNhbGxiYWNrIGhpZGUnKTtcbiogICB9KTtcbipcbiogICBTaG93IGV2ZW50IGxpc3RlbmVyOlxuKlxuKiAgICQod2luZG93KS5vbignYTExeS10b2dnbGUtc2hvdzp0YXJnZXRDYWxsYmFjaycsIGZ1bmN0aW9uKGV2ZW50KSB7XG4qICAgICBjb25zb2xlLmxvZygnYTExeS10b2dnbGUgY2FsbGJhY2sgc2hvdycpO1xuKiAgIH0pO1xuKlxuKi9cbnZhciBpbml0QTExeVRvZ2dsZSA9IGZ1bmN0aW9uIGluaXRBMTF5VG9nZ2xlKCkge307XG4oZnVuY3Rpb24gKCkge1xuICAndXNlIHN0cmljdCc7XG5cbiAgdmFyIGludGVybmFsSWQgPSAwO1xuICB2YXIgdG9nZ2xlc01hcCA9IHt9O1xuICB2YXIgdGFyZ2V0c01hcCA9IHt9O1xuICBmdW5jdGlvbiAkKHNlbGVjdG9yLCBjb250ZXh0KSB7XG4gICAgcmV0dXJuIEFycmF5LnByb3RvdHlwZS5zbGljZS5jYWxsKChjb250ZXh0IHx8IGRvY3VtZW50KS5xdWVyeVNlbGVjdG9yQWxsKHNlbGVjdG9yKSk7XG4gIH1cbiAgZnVuY3Rpb24gZ2V0Q2xvc2VzdFRvZ2dsZShlbGVtZW50KSB7XG4gICAgaWYgKGVsZW1lbnQuY2xvc2VzdCkge1xuICAgICAgcmV0dXJuIGVsZW1lbnQuY2xvc2VzdCgnW2RhdGEtYTExeS10b2dnbGVdJyk7XG4gICAgfVxuICAgIHdoaWxlIChlbGVtZW50KSB7XG4gICAgICBpZiAoZWxlbWVudC5ub2RlVHlwZSA9PT0gMSAmJiBlbGVtZW50Lmhhc0F0dHJpYnV0ZSgnZGF0YS1hMTF5LXRvZ2dsZScpKSB7XG4gICAgICAgIHJldHVybiBlbGVtZW50O1xuICAgICAgfVxuICAgICAgZWxlbWVudCA9IGVsZW1lbnQucGFyZW50Tm9kZTtcbiAgICB9XG4gICAgcmV0dXJuIG51bGw7XG4gIH1cbiAgZnVuY3Rpb24gaGFuZGxlVG9nZ2xlKHRvZ2dsZSkge1xuICAgIHZhciB0YXJnZXQgPSB0b2dnbGUgJiYgdGFyZ2V0c01hcFt0b2dnbGUuZ2V0QXR0cmlidXRlKCdhcmlhLWNvbnRyb2xzJyldO1xuICAgIGlmICghdGFyZ2V0KSB7XG4gICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuICAgIHZhciB0b2dnbGVzID0gdG9nZ2xlc01hcFsnIycgKyB0YXJnZXQuaWRdO1xuICAgIHZhciBpc0V4cGFuZGVkID0gdGFyZ2V0LmdldEF0dHJpYnV0ZSgnYXJpYS1oaWRkZW4nKSA9PT0gJ2ZhbHNlJztcbiAgICB0YXJnZXQuc2V0QXR0cmlidXRlKCdhcmlhLWhpZGRlbicsIGlzRXhwYW5kZWQpO1xuICAgIHRvZ2dsZXMuZm9yRWFjaChmdW5jdGlvbiAodG9nZ2xlKSB7XG4gICAgICB0b2dnbGUuc2V0QXR0cmlidXRlKCdhcmlhLWV4cGFuZGVkJywgIWlzRXhwYW5kZWQpO1xuICAgIH0pO1xuICAgIGlmICh0b2dnbGUuaGFzQXR0cmlidXRlKCdkYXRhLWExMXktY2FsbGJhY2snKSkge1xuICAgICAgdmFyIHRvZ2dsZUNhbGxiYWNrRXZlbnQgPSBkb2N1bWVudC5jcmVhdGVFdmVudCgnRXZlbnQnKTtcbiAgICAgIGlmIChpc0V4cGFuZGVkKSB7XG4gICAgICAgIHRvZ2dsZUNhbGxiYWNrRXZlbnQuaW5pdEV2ZW50KCdhMTF5LXRvZ2dsZS1oaWRlOicgKyB0b2dnbGUuZ2V0QXR0cmlidXRlKCdkYXRhLWExMXktY2FsbGJhY2snKSwgdHJ1ZSwgdHJ1ZSk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICB0b2dnbGVDYWxsYmFja0V2ZW50LmluaXRFdmVudCgnYTExeS10b2dnbGUtc2hvdzonICsgdG9nZ2xlLmdldEF0dHJpYnV0ZSgnZGF0YS1hMTF5LWNhbGxiYWNrJyksIHRydWUsIHRydWUpO1xuICAgICAgfVxuICAgICAgd2luZG93LmRpc3BhdGNoRXZlbnQodG9nZ2xlQ2FsbGJhY2tFdmVudCk7XG4gICAgfVxuICB9XG4gIGluaXRBMTF5VG9nZ2xlID0gZnVuY3Rpb24gaW5pdEExMXlUb2dnbGUoY29udGV4dCkge1xuICAgIHRvZ2dsZXNNYXAgPSAkKCdbZGF0YS1hMTF5LXRvZ2dsZV0nLCBjb250ZXh0KS5yZWR1Y2UoZnVuY3Rpb24gKGFjYywgdG9nZ2xlKSB7XG4gICAgICB2YXIgc2VsZWN0b3IgPSAnIycgKyB0b2dnbGUuZ2V0QXR0cmlidXRlKCdkYXRhLWExMXktdG9nZ2xlJyk7XG4gICAgICBhY2Nbc2VsZWN0b3JdID0gYWNjW3NlbGVjdG9yXSB8fCBbXTtcbiAgICAgIGFjY1tzZWxlY3Rvcl0ucHVzaCh0b2dnbGUpO1xuICAgICAgcmV0dXJuIGFjYztcbiAgICB9LCB0b2dnbGVzTWFwKTtcbiAgICB2YXIgdGFyZ2V0cyA9IE9iamVjdC5rZXlzKHRvZ2dsZXNNYXApO1xuICAgIHRhcmdldHMubGVuZ3RoICYmICQodGFyZ2V0cykuZm9yRWFjaChmdW5jdGlvbiAodGFyZ2V0KSB7XG4gICAgICB2YXIgdG9nZ2xlcyA9IHRvZ2dsZXNNYXBbJyMnICsgdGFyZ2V0LmlkXTtcbiAgICAgIHZhciBpc0V4cGFuZGVkID0gdGFyZ2V0Lmhhc0F0dHJpYnV0ZSgnZGF0YS1hMTF5LXRvZ2dsZS1vcGVuJyk7XG4gICAgICB2YXIgbGFiZWxsZWRieSA9IFtdO1xuICAgICAgdG9nZ2xlcy5mb3JFYWNoKGZ1bmN0aW9uICh0b2dnbGUpIHtcbiAgICAgICAgdG9nZ2xlLmlkIHx8IHRvZ2dsZS5zZXRBdHRyaWJ1dGUoJ2lkJywgJ2ExMXktdG9nZ2xlLScgKyBpbnRlcm5hbElkKyspO1xuICAgICAgICB0b2dnbGUuc2V0QXR0cmlidXRlKCdhcmlhLWNvbnRyb2xzJywgdGFyZ2V0LmlkKTtcbiAgICAgICAgdG9nZ2xlLnNldEF0dHJpYnV0ZSgnYXJpYS1leHBhbmRlZCcsIGlzRXhwYW5kZWQpO1xuICAgICAgICBsYWJlbGxlZGJ5LnB1c2godG9nZ2xlLmlkKTtcbiAgICAgICAgaWYgKHRvZ2dsZS5oYXNBdHRyaWJ1dGUoJ2RhdGEtYTExeS1jYWxsYmFjaycpKSB7XG4gICAgICAgICAgdmFyIHRvZ2dsZUluaXQgPSBkb2N1bWVudC5jcmVhdGVFdmVudCgnRXZlbnQnKTtcbiAgICAgICAgICB0b2dnbGVJbml0LmluaXRFdmVudCgnYTExeS10b2dnbGU6JyArIHRvZ2dsZS5nZXRBdHRyaWJ1dGUoJ2RhdGEtYTExeS1jYWxsYmFjaycpLCB0cnVlLCB0cnVlKTtcbiAgICAgICAgICB3aW5kb3cuZGlzcGF0Y2hFdmVudCh0b2dnbGVJbml0KTtcbiAgICAgICAgfVxuICAgICAgfSk7XG4gICAgICB0YXJnZXQuc2V0QXR0cmlidXRlKCdhcmlhLWhpZGRlbicsICFpc0V4cGFuZGVkKTtcbiAgICAgIHRhcmdldC5zZXRBdHRyaWJ1dGUoJ2ExMXktdG9nZ2xlJywgdHJ1ZSk7XG4gICAgICB0YXJnZXRzTWFwW3RhcmdldC5pZF0gPSB0YXJnZXQ7XG4gICAgfSk7XG4gIH07XG4gIGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgZnVuY3Rpb24gKGV2ZW50KSB7XG4gICAgdmFyIHRvZ2dsZSA9IGdldENsb3Nlc3RUb2dnbGUoZXZlbnQudGFyZ2V0KTtcbiAgICBoYW5kbGVUb2dnbGUodG9nZ2xlKTtcbiAgfSk7XG4gIHdpbmRvdyAmJiAod2luZG93LmExMXlUb2dnbGUgPSBpbml0QTExeVRvZ2dsZSk7XG59KSgpOyIsIlwidXNlIHN0cmljdFwiO1xuXG4oZnVuY3Rpb24gKCkge1xuICAvLyBhMTF5LXRvZ2dsZSBjb25uZWN0ZWQgdG9nZ2xlIGZ1bmN0aW9uc1xuICAvLyA9PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PVxuXG4gIGZ1bmN0aW9uIGNvbGxhcHNlKHRvZ2dsZSkge1xuICAgIHZhciBpZCA9IHRvZ2dsZS5nZXRBdHRyaWJ1dGUoJ2RhdGEtYTExeS10b2dnbGUnKTtcbiAgICB2YXIgY29sbGFwc2libGVCb3ggPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZChpZCk7XG4gICAgY29sbGFwc2libGVCb3guc2V0QXR0cmlidXRlKCdhcmlhLWhpZGRlbicsIHRydWUpO1xuICAgIHRvZ2dsZS5zZXRBdHRyaWJ1dGUoJ2FyaWEtZXhwYW5kZWQnLCBmYWxzZSk7XG4gIH1cbiAgO1xuICBmdW5jdGlvbiBnZXRUb2dnbGVGcm9tVGFyZ2V0KGVsZW1lbnQpIHtcbiAgICB3aGlsZSAoIWVsZW1lbnQuaGFzQXR0cmlidXRlKCdkYXRhLWExMXktdG9nZ2xlJykpIHtcbiAgICAgIGVsZW1lbnQgPSBlbGVtZW50LnBhcmVudE5vZGU7XG4gICAgfVxuICAgIHJldHVybiBlbGVtZW50O1xuICB9XG4gIDtcbiAgZnVuY3Rpb24gY29sbGFwc2VBbGwoZXZlbnQpIHtcbiAgICBncm91cGVkVG9nZ2xlcy5maWx0ZXIoZnVuY3Rpb24gKHRvZ2dsZSkge1xuICAgICAgcmV0dXJuIHRvZ2dsZSAhPT0gZ2V0VG9nZ2xlRnJvbVRhcmdldChldmVudC50YXJnZXQpO1xuICAgIH0pLmZvckVhY2goY29sbGFwc2UpO1xuICB9XG4gIDtcbiAgdmFyIGdyb3VwZWRUb2dnbGVzID0gQXJyYXkucHJvdG90eXBlLnNsaWNlLmNhbGwoZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbCgnLmNvbm5lY3RlZC10b2dnbGVzIFtkYXRhLWExMXktdG9nZ2xlXScpKTtcbiAgZ3JvdXBlZFRvZ2dsZXMuZm9yRWFjaChmdW5jdGlvbiAodG9nZ2xlKSB7XG4gICAgdG9nZ2xlLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgY29sbGFwc2VBbGwpO1xuICB9KTtcbiAgJCgnYVtkYXRhLWExMXktdG9nZ2xlXScpLm9uKCdjbGljaycsIGZ1bmN0aW9uIChldmVudCkge1xuICAgIGV2ZW50LnByZXZlbnREZWZhdWx0KCk7XG4gIH0pO1xufSkoKTsiLCJcInVzZSBzdHJpY3RcIjtcblxuLy8gQ3VzdG9tIGZpbGUgdXBsb2FkIGZvcm0gZmllbGRzXG4vLyA9PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PVxuLy8gU2VlIGRlbW8gYXQgaHR0cDovL3R5bXBhbnVzLm5ldC9jb2Ryb3BzLzIwMTUvMDkvMTUvc3R5bGluZy1jdXN0b21pemluZy1maWxlLWlucHV0cy1zbWFydC13YXkvXG4vLyA9PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PVxuKGZ1bmN0aW9uICgpIHtcbiAgaWYgKCEkZm9ybXMubGVuZ3RoKSByZXR1cm47XG4gICRmb3Jtcy5maW5kKCcuZm9ybV9fZmllbGQtLXVwbG9hZCwgLmZvcm1fX2ZpZWxkLS1pbWFnZS11cGxvYWQnKS5lYWNoKGZ1bmN0aW9uICgpIHtcbiAgICB2YXIgJGlucHV0ID0gJCh0aGlzKSxcbiAgICAgICRsYWJlbCA9ICRpbnB1dC5jbG9zZXN0KCcuZm9ybV9fY29udHJvbCcpLmZpbmQoJy5mb3JtX19sYWJlbCcpLFxuICAgICAgbGFiZWxWYWwgPSAkbGFiZWwudGV4dCgpLFxuICAgICAgY2xvbmVkTGFiZWxDbGFzcyA9ICdmb3JtX19sYWJlbC0tdXBsb2FkJztcblxuICAgIC8vIE9ubHkgYXBwbHkgdGhlIGZvbGxvd2luZyBqYXZhc2NyaXB0IGlmIHdlJ3JlIE5PVCB1c2luZyBkcm9wem9uZVxuICAgIGlmICghJGlucHV0LnBhcmVudCgnLmZvcm1fX2NvbXBvbmVudC0tZmlsZScpLmxlbmd0aCAmJiAhJGlucHV0LnBhcmVudCgnLmZvcm1fX2NvbXBvbmVudC0taW1hZ2UtdXBsb2FkJykubGVuZ3RoKSByZXR1cm47XG4gICAgaWYgKCQodGhpcykuaGFzQ2xhc3MoJ2Zvcm1fX2ZpZWxkLS1pbWFnZS11cGxvYWQnKSkge1xuICAgICAgY2xvbmVkTGFiZWxDbGFzcyA9ICdmb3JtX19sYWJlbC0taW1hZ2UtdXBsb2FkJztcbiAgICB9XG4gICAgJGlucHV0LmFmdGVyKCRsYWJlbC5jbG9uZSgpLmFkZENsYXNzKGNsb25lZExhYmVsQ2xhc3MpKTtcbiAgICAkbGFiZWwucmVwbGFjZVdpdGgoZnVuY3Rpb24gKCkge1xuICAgICAgcmV0dXJuICc8c3BhbiBjbGFzcz1cImZvcm1fX2xhYmVsXCI+JyArIHRoaXMuaW5uZXJIVE1MICsgJzwvc3Bhbj4nO1xuICAgIH0pO1xuICAgICRsYWJlbCA9ICRpbnB1dC5uZXh0KCcuZm9ybV9fbGFiZWwnKTtcbiAgICAkaW5wdXQub24oJ2NoYW5nZScsIGZ1bmN0aW9uIChldmVudCkge1xuICAgICAgdmFyIGZpbGVOYW1lID0gJyc7XG4gICAgICBpZiAoZXZlbnQudGFyZ2V0LnZhbHVlKSB7XG4gICAgICAgIGZpbGVOYW1lID0gZXZlbnQudGFyZ2V0LnZhbHVlLnNwbGl0KCdcXFxcJykucG9wKCk7XG4gICAgICB9XG4gICAgICBpZiAoZmlsZU5hbWUgIT09ICcnKSB7XG4gICAgICAgICRsYWJlbC50ZXh0KGZpbGVOYW1lKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgICRsYWJlbC50ZXh0KGxhYmVsVmFsKTtcbiAgICAgIH1cbiAgICB9KTtcbiAgICAkaW5wdXQub24oJ2ZvY3VzJywgZnVuY3Rpb24gKCkge1xuICAgICAgJGlucHV0LmFkZENsYXNzKCdoYXMtZm9jdXMnKTtcbiAgICB9KS5vbignZm9jdXNvdXQnLCBmdW5jdGlvbiAoKSB7XG4gICAgICAkaW5wdXQucmVtb3ZlQ2xhc3MoJ2hhcy1mb2N1cycpO1xuICAgIH0pO1xuICB9KTtcbn0pKCk7IiwiXCJ1c2Ugc3RyaWN0XCI7XG5cbi8qKlxuICogVG9nZ2xlcyBlbGVtZW50cyBiZXR3ZWVuIGRlc2t0b3AgYW5kIG1vYmlsZVxuICpcbiAqIFVzZWZ1bCBpZiBlbGVtZW50cyBuZWVkIHRvIGJlIHNob3duXG4gKiBvbiBkZXNrdG9wIGFuZCBoaWRkZW4gb24gbW9iaWxlXG4gKlxuICogQWRkIG9uIERPTUNvbnRlbnRMb2FkZWQgYW5kIFJlc2l6ZVxuICpcbiAqIEBwYXJhbSB7SFRNTEVsZW1lbnR9ICRlbGVtICAgLSBUaGUgZWxlbWVudFxuICogQHBhcmFtIHtIVE1MRWxlbWVudH0gJHRvZ2dsZSAtIFRoZSB0b2dnbGVcbiAqXG4gKiBAcmV0dXJuIHtmdW5jdGlvbn0gQSBkZWJvdW5jZSBmdW5jdGlvblxuICovXG5mdW5jdGlvbiB0b2dnbGVNb2JpbGVTd2FwKCRlbGVtLCAkdG9nZ2xlLCBicmVha3BvaW50KSB7XG4gIHZhciByZXNpemUgPSBhcmd1bWVudHMubGVuZ3RoID4gMyAmJiBhcmd1bWVudHNbM10gIT09IHVuZGVmaW5lZCA/IGFyZ3VtZW50c1szXSA6IGZhbHNlO1xuICBpZiAoISRlbGVtKSByZXR1cm47XG4gIGlmICghJHRvZ2dsZSkgcmV0dXJuO1xuICBicmVha3BvaW50ID0gdHlwZW9mIGJyZWFrcG9pbnQgPT09ICd1bmRlZmluZWQnID8gYnJlYWtwb2ludHMubW9iaWxlIDogYnJlYWtwb2ludDtcbiAgalF1ZXJ5LmV4dGVuZCh2ZXJnZSk7XG4gIGlmICh2ZXJnZS52aWV3cG9ydFcoKSA+PSBicmVha3BvaW50KSB7XG4gICAgJGVsZW0uc2V0QXR0cmlidXRlKCdhcmlhLWhpZGRlbicsICdmYWxzZScpO1xuICAgICRlbGVtLnNldEF0dHJpYnV0ZSgnZGF0YS10b2dnbGUtbW9iaWxlLXN3YXAnLCAnYWJvdmUtJyArIGJyZWFrcG9pbnQpO1xuICAgIFtdLmZvckVhY2guY2FsbCgkdG9nZ2xlLCBmdW5jdGlvbiAoJGJ1dHRvbikge1xuICAgICAgJGJ1dHRvbi5zZXRBdHRyaWJ1dGUoJ2FyaWEtZXhwYW5kZWQnLCAndHJ1ZScpO1xuICAgIH0pO1xuICB9IGVsc2Uge1xuICAgIGlmIChyZXNpemUgPT09IGZhbHNlKSB7XG4gICAgICAkZWxlbS5zZXRBdHRyaWJ1dGUoJ2RhdGEtdG9nZ2xlLW1vYmlsZS1zd2FwJywgJ2JlbG93LScgKyBicmVha3BvaW50KTtcbiAgICB9XG4gICAgaWYgKCRlbGVtLmdldEF0dHJpYnV0ZSgnZGF0YS10b2dnbGUtbW9iaWxlLXN3YXAnKSA9PT0gJ2Fib3ZlLScgKyBicmVha3BvaW50KSB7XG4gICAgICAkZWxlbS5zZXRBdHRyaWJ1dGUoJ2FyaWEtaGlkZGVuJywgJ3RydWUnKTtcbiAgICAgIFtdLmZvckVhY2guY2FsbCgkdG9nZ2xlLCBmdW5jdGlvbiAoJGJ1dHRvbikge1xuICAgICAgICAkYnV0dG9uLnNldEF0dHJpYnV0ZSgnYXJpYS1leHBhbmRlZCcsICdmYWxzZScpO1xuICAgICAgfSk7XG4gICAgICAkZWxlbS5zZXRBdHRyaWJ1dGUoJ2RhdGEtdG9nZ2xlLW1vYmlsZS1zd2FwJywgJ2JlbG93LScgKyBicmVha3BvaW50KTtcbiAgICB9XG4gIH1cbiAgcmV0dXJuIGRlYm91bmNlKGZ1bmN0aW9uICgpIHtcbiAgICB0b2dnbGVNb2JpbGVTd2FwKCRlbGVtLCAkdG9nZ2xlLCBicmVha3BvaW50LCByZXNpemUpO1xuICB9LCAxMDApO1xufVxuOyIsIlwidXNlIHN0cmljdFwiO1xuXG52YXIgbmF2aWdhdGlvbiA9IGZ1bmN0aW9uICgpIHtcbiAgLyoqXG4gICAqIFRvZ2dsZSBNZW51LlxuICAgKlxuICAgKiBAcGFyYW0ge09iamVjdH0gdG9nZ2xlVHlwZSAtIG1lbnUgLyBzZWFyY2ggLyBwYWdlc0luXG4gICAqXG4gICAqIFJlZmVyIHRvIGdsb2JhbHMuanMgZm9yIHByb3BlcnRpZXMgd2l0aGluIHRoZXNlIG9iamVjdHNcbiAgICovXG4gIHZhciBtZW51VG9nZ2xlID0gZnVuY3Rpb24gbWVudVRvZ2dsZSh0b2dnbGVUeXBlKSB7XG4gICAgLyoqXG4gICAgICogTG9vcGluZyB0aHJvdWdoIHRvZ2dsZXMgaW4gY2FzZSB0aGVyZSBhcmUgbXVsdGlwbGVcbiAgICAgKiBidXR0b25zIHRvZ2dsaW5nIHRoZSBzYW1lIGNvbnRlbnRcbiAgICAgKi9cbiAgICBbXS5mb3JFYWNoLmNhbGwodG9nZ2xlVHlwZS50b2dnbGUsIGZ1bmN0aW9uIChlbGVtKSB7XG4gICAgICBlbGVtLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgZnVuY3Rpb24gKCkge1xuICAgICAgICBpZiAodG9nZ2xlVHlwZS5uYXZpZ2F0aW9uLmdldEF0dHJpYnV0ZSgnYXJpYS1oaWRkZW4nKSA9PT0gJ3RydWUnKSB7XG4gICAgICAgICAgb3Blbk1lbnUodG9nZ2xlVHlwZSk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgY2xvc2VNZW51KHRvZ2dsZVR5cGUpO1xuICAgICAgICB9XG4gICAgICB9KTtcbiAgICB9KTtcbiAgfTtcblxuICAvKipcbiAgICogT3BlbnMgdGhlIG1lbnUuXG4gICAqIElmIE1lbnUgaXMgY2xvc2VkLCBhZGQgY2xhc3NcbiAgICpcbiAgICogQHBhcmFtIHtPYmplY3R9IHRvZ2dsZVR5cGUgIC0gcGFzc2VkIGZyb20gJ21lbnVUb2dnbGUoKSdcbiAgICovXG4gIHZhciBvcGVuTWVudSA9IGZ1bmN0aW9uIG9wZW5NZW51KHRvZ2dsZVR5cGUpIHtcbiAgICAvLyBzY3JvbGxMb2NrKCk7IC8vIExvY2sgc2Nyb2xsXG5cbiAgICBzZXRUaW1lb3V0KGZ1bmN0aW9uICgpIHtcbiAgICAgIHRvZ2dsZVR5cGUubmF2aWdhdGlvbi5jbGFzc0xpc3QuYWRkKCdpcy1vcGVuJyk7XG4gICAgICBib2R5LmNsYXNzTGlzdC5hZGQoJ21lbnUtb3BlbicpO1xuICAgIH0sIDUpO1xuICB9O1xuXG4gIC8qKlxuICAgKiBDbG9zZXMgdGhlIG1lbnUuXG4gICAqIElmIE1lbnUgaXMgb3BlbiwgcmVtb3ZlIGNsYXNzXG4gICAqXG4gICAqIEBwYXJhbSB7T2JqZWN0fSB0b2dnbGVUeXBlICAtIHBhc3NlZCBmcm9tICdtZW51VG9nZ2xlKCknXG4gICAqL1xuICB2YXIgY2xvc2VNZW51ID0gZnVuY3Rpb24gY2xvc2VNZW51KHRvZ2dsZVR5cGUpIHtcbiAgICAvLyBzY3JvbGxMb2NrKGZhbHNlKTsgLy8gVW5sb2NrIHNjcm9sbCBsb2NrXG5cbiAgICBzZXRUaW1lb3V0KGZ1bmN0aW9uICgpIHtcbiAgICAgIHRvZ2dsZVR5cGUubmF2aWdhdGlvbi5jbGFzc0xpc3QucmVtb3ZlKCdpcy1vcGVuJyk7XG4gICAgICBib2R5LmNsYXNzTGlzdC5yZW1vdmUoJ21lbnUtb3BlbicpO1xuICAgIH0sIDUpO1xuICB9O1xuXG4gIC8qKlxuICAgKiBDbG9zZSBhbGwgbWVudXMuXG4gICAqXG4gICAqIEBwYXJhbSB7SFRNTEVsZW1lbnR9IGVsZW0gLSBUaGUgdG9nZ2xlIGJ1dHRvblxuICAgKlxuICAgKiBBcmd1bWVudCBpcyBwYXNzZWQgZnJvbSBmb3JFYWNoIGluICdtZW51VG9nZ2xlKCknXG4gICAqL1xuICB2YXIgY2xvc2VBbGxNZW51cyA9IGZ1bmN0aW9uIGNsb3NlQWxsTWVudXMoZWxlbSkge1xuICAgIGlmIChlbGVtLmdldEF0dHJpYnV0ZSgnYXJpYS1leHBhbmRlZCcpID09PSAnZmFsc2UnKSB7XG4gICAgICBbXS5mb3JFYWNoLmNhbGwoaGVhZGVyVG9nZ2xlcywgZnVuY3Rpb24gKHRvZ2dsZSkge1xuICAgICAgICB2YXIgY29udGFpbmVyQ2xhc3MgPSB0b2dnbGUuZ2V0QXR0cmlidXRlKCdkYXRhLWExMXktdG9nZ2xlJyksXG4gICAgICAgICAgY29udGFpbmVyID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoY29udGFpbmVyQ2xhc3MpO1xuICAgICAgICB0b2dnbGUuc2V0QXR0cmlidXRlKCdhcmlhLWV4cGFuZGVkJywgJ2ZhbHNlJyk7XG4gICAgICAgIGNvbnRhaW5lci5zZXRBdHRyaWJ1dGUoJ2FyaWEtaGlkZGVuJywgJ3RydWUnKTtcbiAgICAgICAgY29udGFpbmVyLmNsYXNzTGlzdC5yZW1vdmUoJ2lzLW9wZW4nKTtcbiAgICAgICAgYm9keS5jbGFzc0xpc3QucmVtb3ZlKCdtZW51LW9wZW4nKTtcbiAgICAgIH0pO1xuICAgIH1cbiAgfTtcblxuICAvKipcbiAgICogVG9nZ2xlIHRoZSBzZWFyY2ggZm9ybSBpbiBoZWFkZXJcbiAgICovXG4gIHZhciBzZWFyY2hUb2dnbGUgPSBmdW5jdGlvbiBzZWFyY2hUb2dnbGUoKSB7XG4gICAgc2VhcmNoLm5hdmlnYXRpb24uY2xhc3NMaXN0LnRvZ2dsZSgnaXMtYWN0aXZlJyk7XG4gICAgdmFyIHNlYXJjaEV4cGFuZGVkID0gc2VhcmNoLm5hdmlnYXRpb24uY2xhc3NMaXN0LmNvbnRhaW5zKCdpcy1hY3RpdmUnKTtcbiAgICBpZiAoc2VhcmNoRXhwYW5kZWQpIHtcbiAgICAgIHNldFRpbWVvdXQoZnVuY3Rpb24gKCkge1xuICAgICAgICBzaXRlLnNpdGUuY2xhc3NMaXN0LmFkZCgnc2VhcmNoLWlzLW9wZW4nKTtcbiAgICAgICAgc2VhcmNoLm5hdmlnYXRpb24uY2xhc3NMaXN0LmFkZCgnaXMtb3BlbicpO1xuICAgICAgICBib2R5LmNsYXNzTGlzdC5hZGQoJ3NlYXJjaC1pcy1vcGVuJyk7XG4gICAgICB9LCA1MCk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHNldFRpbWVvdXQoZnVuY3Rpb24gKCkge1xuICAgICAgICBzaXRlLnNpdGUuY2xhc3NMaXN0LnJlbW92ZSgnc2VhcmNoLWlzLW9wZW4nKTtcbiAgICAgICAgc2VhcmNoLm5hdmlnYXRpb24uY2xhc3NMaXN0LnJlbW92ZSgnaXMtb3BlbicpO1xuICAgICAgICBib2R5LmNsYXNzTGlzdC5yZW1vdmUoJ3NlYXJjaC1pcy1vcGVuJyk7XG4gICAgICB9LCAyMDApO1xuICAgIH1cbiAgfTtcblxuICAvKipcbiAgICogRXhwb3NlcyB0aGUgbWV0aG9kc1xuICAgKi9cbiAgcmV0dXJuIHtcbiAgICB0b2dnbGU6IG1lbnVUb2dnbGUsXG4gICAgc2VhcmNoVG9nZ2xlOiBzZWFyY2hUb2dnbGVcbiAgfTtcbn0oKTsiLCJcInVzZSBzdHJpY3RcIjtcblxuZnVuY3Rpb24gX3R5cGVvZihvKSB7IFwiQGJhYmVsL2hlbHBlcnMgLSB0eXBlb2ZcIjsgcmV0dXJuIF90eXBlb2YgPSBcImZ1bmN0aW9uXCIgPT0gdHlwZW9mIFN5bWJvbCAmJiBcInN5bWJvbFwiID09IHR5cGVvZiBTeW1ib2wuaXRlcmF0b3IgPyBmdW5jdGlvbiAobykgeyByZXR1cm4gdHlwZW9mIG87IH0gOiBmdW5jdGlvbiAobykgeyByZXR1cm4gbyAmJiBcImZ1bmN0aW9uXCIgPT0gdHlwZW9mIFN5bWJvbCAmJiBvLmNvbnN0cnVjdG9yID09PSBTeW1ib2wgJiYgbyAhPT0gU3ltYm9sLnByb3RvdHlwZSA/IFwic3ltYm9sXCIgOiB0eXBlb2YgbzsgfSwgX3R5cGVvZihvKTsgfVxuLy8gIFNpdGVpbXByb3ZlIGZpeGVzIGZvciBlbWJlZGRlZCBtYXBzXG4vLyA9PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PVxuXG5mdW5jdGlvbiBpbml0TWFwcygpIHtcbiAgLy8gT1JCSVQtMTMwIC0gV2Ugd2lsbCBubyBsb25nZXIgdHJ5IHRvIGZpeCBTaXRlaW1wcm92ZSBlcnJvcnMgb24gR29vZ2xlIE1hcHNcbiAgLy8gaHR0cHM6Ly9pc3N1ZXRyYWNrZXIuZ29vZ2xlLmNvbS9pc3N1ZXMvNjk1NDE3OTJcbiAgLy8gQWR2aWNlIGZvciBjbGllbnRzIHRvIGNvbmZvcm0gd2l0aCBXQ0FHIDIuMSBBQSBzdGFuZGFyZCBpcyB0byBwcm92aWRlIHRleHQgYWx0ZXJuYXRpdmVzIGZvciB0aGUgaW5mb3JtYXRpb24gaW4gdGhlIG1hcC5cbiAgcmV0dXJuO1xufVxuZnVuY3Rpb24gc2tpcE1hcHMoKSB7XG4gIGlmICgodHlwZW9mIHNraXBFbWJlZGRlZE1hcHNGb3J3YXJkcyA9PT0gXCJ1bmRlZmluZWRcIiA/IFwidW5kZWZpbmVkXCIgOiBfdHlwZW9mKHNraXBFbWJlZGRlZE1hcHNGb3J3YXJkcykpICE9PSAnb2JqZWN0JyB8fCAodHlwZW9mIHNraXBFbWJlZGRlZE1hcHNCYWNrd2FyZHMgPT09IFwidW5kZWZpbmVkXCIgPyBcInVuZGVmaW5lZFwiIDogX3R5cGVvZihza2lwRW1iZWRkZWRNYXBzQmFja3dhcmRzKSkgIT09ICdvYmplY3QnKSB7XG4gICAgcmV0dXJuO1xuICB9XG4gIHZhciAkc2tpcE1hcEJ1dHRvbkZvcndhcmRzID0gJChza2lwRW1iZWRkZWRNYXBzRm9yd2FyZHMpO1xuICB2YXIgJHNraXBNYXBCdXR0b25CYWNrd2FyZHMgPSAkKHNraXBFbWJlZGRlZE1hcHNCYWNrd2FyZHMpO1xuICB2YXIgJHNraXBNYXBCdXR0b25zID0gJHNraXBNYXBCdXR0b25Gb3J3YXJkcy5hZGQoJHNraXBNYXBCdXR0b25CYWNrd2FyZHMpO1xuICAkc2tpcE1hcEJ1dHRvbnMuZm9jdXMoZnVuY3Rpb24gKCkge1xuICAgICQodGhpcykucmVtb3ZlQ2xhc3MoJ3Zpc3VhbGx5LWhpZGRlbicpO1xuICB9KTtcbiAgJHNraXBNYXBCdXR0b25zLmJsdXIoZnVuY3Rpb24gKCkge1xuICAgICQodGhpcykuYWRkQ2xhc3MoJ3Zpc3VhbGx5LWhpZGRlbicpO1xuICB9KTtcbiAgJHNraXBNYXBCdXR0b25zLm9uKCdjbGljaycsIGZ1bmN0aW9uIChldmVudCkge1xuICAgIGV2ZW50LnByZXZlbnREZWZhdWx0KCk7XG4gICAgdmFyICR0aGlzQnV0dG9uID0gJCh0aGlzKSxcbiAgICAgICRwYXJlbnRXcmFwcGVyID0gJHRoaXNCdXR0b24uY2xvc2VzdCgnLmZvcm1fX2NvbXBvbmVudC0tZ29vZ2xlLW1hcCwgLmZvcm1fX2NvbXBvbmVudC0tZ29vZ2xlX21hcCwgLmZvcm1fX2NvbXBvbmVudC0tZXNyaSwgLmZvcm1fX2NvbXBvbmVudC0tbG9jYXRpb24sIC5kZWZpbml0aW9uX19jb250ZW50LS1nb29nbGUtbWFwLCAuaW4teW91ci1hcmVhLXJlc3VsdHMnKTtcbiAgICBpZiAoJHRoaXNCdXR0b24uaGFzQ2xhc3MoJ2pzLW1hcC1za2lwLWZvcndhcmRzJykpIHtcbiAgICAgIHZhciAkdGFyZ2V0QnV0dG9uID0gJHBhcmVudFdyYXBwZXIuZmluZCgnLmpzLW1hcC1za2lwLWJhY2t3YXJkcycpO1xuICAgIH0gZWxzZSB7XG4gICAgICB2YXIgJHRhcmdldEJ1dHRvbiA9ICRwYXJlbnRXcmFwcGVyLmZpbmQoJy5qcy1tYXAtc2tpcC1mb3J3YXJkcycpO1xuICAgIH1cbiAgICBpZiAoISR0YXJnZXRCdXR0b24ubGVuZ3RoKSByZXR1cm47XG4gICAgJHRhcmdldEJ1dHRvbi5mb2N1cygpO1xuICB9KTtcbn0iLCIndXNlIHN0cmljdCc7XG5cbi8qXG4gKiBDQVJPVVNFTFxuICogPT09PT09PT09PVxuICpcbiAqIFVzZXMgRmxpY2tpdHkgdi5eMiDigJMgaHR0cHM6Ly9mbGlja2l0eS5tZXRhZml6enkuY28vb3B0aW9ucy5odG1sXG4gKiBJbmNsdWRlcyBjdXN0b21pc2F0aW9ucyB0byBtaW1pYyB0aGUgZnVuY3Rpb25hbGl0eSBvZiBodHRwczovL3d3dy53My5vcmcvV0FJL3R1dG9yaWFscy9jYXJvdXNlbHMvd29ya2luZy1leGFtcGxlL1xuICpcbiAqIEV4YW1wbGU6XG4gKlxuICogY2Fyb3VzZWxJbml0KCcuanMtY2Fyb3VzZWwnLCAnLnNsaWRlJyk7XG4gKlxuICogT3B0aW9ucyAoY2FuIGJlIGFsdGVyZWQgaW4gdGhlIG1hcmt1cCk6XG4gKlxuICogPGRpdiBjbGFzcz1cImNhcm91c2VsIGpzLWNhcm91c2VsXCIgZGF0YS1jYXJvdXNlbC10aXRsZT1cIk15IENhcm91c2VsXCI+IC8vIEEgZGVzY3JpcHRpdmUgbmFtZSBvZiB0aGUgY2Fyb3VzZWwgZm9yIHNjcmVlbnJlYWRlcnMuIFdpbGwgZGVmYXVsdCB0byB0aGUgZmlyc3QgSDEsIEgyIG9yIC53aWRnZXRfX2hlYWRpbmcgLSB3aXRoIFwiU2xpZGVzaG93IFhcIiBhcyBhIGZhbGxiYWNrXG4gKlxuICogPGRpdiBjbGFzcz1cImNhcm91c2VsIGpzLWNhcm91c2VsXCIgZGF0YS1jYXJvdXNlbC1hdXRvcGxheT1cInRydWVcIj5cbiAqIE9SXG4gKiA8ZGl2IGNsYXNzPVwiY2Fyb3VzZWwganMtY2Fyb3VzZWxcIiBkYXRhLWNhcm91c2VsLWF1dG9wbGF5PVwiMTUwMFwiPiAoaW4gbWlsbGlzZWNvbmRzKVxuICpcbiAqIDxkaXYgY2xhc3M9XCJjYXJvdXNlbCBqcy1jYXJvdXNlbFwiIGRhdGEtY2Fyb3VzZWwtZG90cz1cImZhbHNlXCI+IC8vIFRvIHJlbW92ZSB0aGUgZG90c1xuICogT1JcbiAqIDxkaXYgY2xhc3M9XCJjYXJvdXNlbCBqcy1jYXJvdXNlbFwiIGRhdGEtY2Fyb3VzZWwtZG90cz1cIiR4ICR5ICRzdGFja1wiPiAvLyBPcHRpb25hbCBDU1Mgb3ZlcnJpZGVzIC0gcG9zaXRpb25zIHRoZSBkb3RzICdjZW50ZXIgYm90dG9tIGhvcml6b250YWwnIChkZWZhdWx0KSwgJ3JpZ2h0IHRvcCB2ZXJ0aWNhbCcsICdsZWZ0IGJvdHRvbSBob3Jpem9udGFsJ1xuICpcbiAqIDxkaXYgY2xhc3M9XCJjYXJvdXNlbCBqcy1jYXJvdXNlbFwiIGRhdGEtY2Fyb3VzZWwtYXJyb3dzPVwiZmFsc2VcIj4gLy8gVG8gcmVtb3ZlIHRoZSBwcmV2aW91cyBhbmQgbmV4dCBidXR0b25zXG4gKiBPUlxuICogPGRpdiBjbGFzcz1cImNhcm91c2VsIGpzLWNhcm91c2VsXCIgZGF0YS1jYXJvdXNlbC1hcnJvd3M9XCIkeCAkeVwiPiAvLyBPcHRpb25hbCBDU1Mgb3ZlcnJpZGVzIC0gcG9zaXRpb25zIHRoZSBhcnJvd3MgJ29wcG9zaXRlIGNlbnRlcicgKGRlZmF1bHQpLCAncmlnaHQgdG9wJywgJ2xlZnQgYm90dG9tJ1xuICpcbiAqIDxkaXYgY2xhc3M9XCJjYXJvdXNlbCBqcy1jYXJvdXNlbFwiIGRhdGEtY2Fyb3VzZWwtZHJhZ2dhYmxlPVwiZmFsc2VcIj4gLy8gZGlzYWJsZSBmbGlja2l0eSdzIGRyYWdnYWJsZSBvcHRpb246IGh0dHBzOi8vZmxpY2tpdHkubWV0YWZpenp5LmNvL29wdGlvbnMuaHRtbCNkcmFnZ2FibGVcbiAqXG4gKiA8ZGl2IGNsYXNzPVwiY2Fyb3VzZWwganMtY2Fyb3VzZWxcIiBkYXRhLWNhcm91c2VsLWFkYXB0aXZlLWhlaWdodD1cInRydWVcIj4gLy8gZW5hYmxlIGZsaWNraXR5J3MgYWRhcHRpdmUgaGVpZ2h0IG9wdGlvbjogaHR0cHM6Ly9mbGlja2l0eS5tZXRhZml6enkuY28vb3B0aW9ucy5odG1sI2FkYXB0aXZlaGVpZ2h0XG4gKlxuKi9cbmZ1bmN0aW9uIHBhdXNlQ3VycmVudENhcm91c2VsKGVsZW1lbnQpIHtcbiAgJChlbGVtZW50KS5jbG9zZXN0KCcuZmxpY2tpdHktZW5hYmxlZCcpLmZsaWNraXR5KCdzdG9wUGxheWVyJyk7XG59XG5cbi8vIEFkZCB0ZXh0IHRvIGJ1dHRvbnNcbmZ1bmN0aW9uIGZsaWNraXR5UGFnaW5hdGlvblRleHQoJGVsLCBjYXJvdXNlbE5hbWUsIGF1dG9QbGF5U3BlZWQpIHtcbiAgJGVsLmZpbmQoJy5mbGlja2l0eS1wcmV2LW5leHQtYnV0dG9uLm5leHQnKS5hdHRyKCdhcmlhLWxhYmVsJywgJ05leHQgc2xpZGU6ICcgKyBjYXJvdXNlbE5hbWUpLmFwcGVuZCgnPHNwYW4gY2xhc3M9XCJ2aXN1YWxseS1oaWRkZW5cIj5OZXh0IHNsaWRlOiAnICsgY2Fyb3VzZWxOYW1lICsgJzwvc3Bhbj4nKTtcbiAgJGVsLmZpbmQoJy5mbGlja2l0eS1wcmV2LW5leHQtYnV0dG9uLnByZXZpb3VzJykuYXR0cignYXJpYS1sYWJlbCcsICdQcmV2aW91cyBzbGlkZTogJyArIGNhcm91c2VsTmFtZSkuYXBwZW5kKCc8c3BhbiBjbGFzcz1cInZpc3VhbGx5LWhpZGRlblwiPlByZXZpb3VzIHNsaWRlOiAnICsgY2Fyb3VzZWxOYW1lICsgJzwvc3Bhbj4nKTtcbiAgJGVsLmZpbmQoJy5mbGlja2l0eS1idXR0b24taWNvbicpLmF0dHIoe1xuICAgICdwcmVzZXJ2ZUFzcGVjdFJhdGlvJzogJ3hNaW5ZTWlkJyxcbiAgICAnYXJpYS1oaWRkZW4nOiAndHJ1ZScsXG4gICAgJ2ZvY3VzYWJsZSc6ICdmYWxzZSdcbiAgfSk7XG4gIGlmIChhdXRvUGxheVNwZWVkKSB7XG4gICAgJGVsLmZpbmQoJy5mbGlja2l0eS1wYWdlLWRvdHMnKS5hcHBlbmQoJzxsaSBjbGFzcz1cImNhcm91c2VsX19wbGF5LXBhdXNlLXdyYXBwZXJcIj48YnV0dG9uIGNsYXNzPVwiY2Fyb3VzZWxfX3BsYXktcGF1c2VcIj48c3BhbiBjbGFzcz1cInZpc3VhbGx5LWhpZGRlblwiPjxzcGFuIGNsYXNzPVwicGxheS1wYXVzZVwiPlBhdXNlPC9zcGFuPiAnICsgY2Fyb3VzZWxOYW1lICsgJzwvc3Bhbj48L2J1dHRvbj48L2xpPicpO1xuICB9XG59XG5mdW5jdGlvbiB3cmFwRmxpY2tpdHlQYWdlRG90cygkY3VycmVudENhcm91c2VsLCBzaG93RG90cywgY2Fyb3VzZWxOYW1lLCBjYXJvdXNlbFNsaWRlQ2xhc3MsIHNsaWRlVGl0bGVDbGFzcykge1xuICBpZiAoIXNob3dEb3RzIHx8ICEkY3VycmVudENhcm91c2VsLmxlbmd0aCkgcmV0dXJuO1xuICB2YXIgJHBhZ2VEb3RzID0gJGN1cnJlbnRDYXJvdXNlbC5maW5kKCcuZmxpY2tpdHktcGFnZS1kb3RzJyksXG4gICAgJGRvdHMgPSAkcGFnZURvdHMuZmluZCgnLmRvdCcpLFxuICAgIHNsaWRlVGl0bGVDbGFzcyA9IHR5cGVvZiBzbGlkZVRpdGxlQ2xhc3MgIT09ICd1bmRlZmluZWQnID8gc2xpZGVUaXRsZUNsYXNzIDogJy5jYXJvdXNlbF9faGVhZGluZyc7XG4gICRwYWdlRG90cy53cmFwKCc8ZGl2IGNsYXNzPVwiZmxpY2tpdHktcGFnZS1kb3RzLXdyYXBwZXJcIj48L2Rpdj4nKTtcbiAgJGRvdHMucmVtb3ZlQXR0cignYXJpYS1sYWJlbCcpLmVhY2goZnVuY3Rpb24gKGluZGV4KSB7XG4gICAgdmFyICRkb3QgPSAkKHRoaXMpLFxuICAgICAgZG90VGV4dCA9ICdTbGlkZSAnICsgKGluZGV4ICsgMSksXG4gICAgICAkdGFyZ2V0U2xpZGVIZWFkaW5nID0gJGN1cnJlbnRDYXJvdXNlbC5maW5kKGNhcm91c2VsU2xpZGVDbGFzcyArICc6ZXEoJyArIGluZGV4ICsgJyknKS5maW5kKHNsaWRlVGl0bGVDbGFzcykudGV4dCgpO1xuICAgIGlmICgkdGFyZ2V0U2xpZGVIZWFkaW5nLmxlbmd0aCkge1xuICAgICAgZG90VGV4dCArPSAnOiAnICsgJHRhcmdldFNsaWRlSGVhZGluZztcbiAgICB9XG4gICAgdmFyICRuZXdCdXR0b24gPSAkKCc8YnV0dG9uIGNsYXNzPVwiZmxpY2tpdHktcGFnZS1kb3RzX19idXR0b25cIj48c3BhbiBjbGFzcz1cInZpc3VhbGx5LWhpZGRlblwiPicgKyBkb3RUZXh0ICsgJzwvc3Bhbj48L2J1dHRvbj4nKTtcbiAgICAkZG90LmFwcGVuZCgkbmV3QnV0dG9uKTtcbiAgICAkbmV3QnV0dG9uLm9uKCdjbGljaycsIGZ1bmN0aW9uIChldmVudCkge1xuICAgICAgZXZlbnQucHJldmVudERlZmF1bHQoKTtcbiAgICAgICQodGhpcykuY2xvc2VzdCgnLmRvdCcpLnRyaWdnZXIoJ2NsaWNrJyk7XG4gICAgICAkY3VycmVudENhcm91c2VsLmZpbmQoJy5jYXJvdXNlbF9fcGxheS1wYXVzZScpLmFkZENsYXNzKCdwYXVzZWQnKTtcbiAgICAgICRjdXJyZW50Q2Fyb3VzZWwuZmluZCgnLmNhcm91c2VsX19wbGF5LXBhdXNlIC5wbGF5LXBhdXNlJykudGV4dCgnUGxheScpO1xuICAgIH0pO1xuICB9KTtcbn1cbmZ1bmN0aW9uIHdyYXBGbGlja2l0eVByZXZOZXh0QnV0dG9ucygkY3VycmVudENhcm91c2VsLCBzaG93QXJyb3dzKSB7XG4gIGlmICghc2hvd0Fycm93cyB8fCAhJGN1cnJlbnRDYXJvdXNlbC5sZW5ndGgpIHJldHVybjtcbiAgdmFyICRwcmV2QnV0dG9uID0gJGN1cnJlbnRDYXJvdXNlbC5maW5kKCcuZmxpY2tpdHktcHJldi1uZXh0LWJ1dHRvbi5wcmV2aW91cycpLFxuICAgICRuZXh0QnV0dG9uID0gJGN1cnJlbnRDYXJvdXNlbC5maW5kKCcuZmxpY2tpdHktcHJldi1uZXh0LWJ1dHRvbi5uZXh0JyksXG4gICAgJHZpZXdwb3J0ID0gJGN1cnJlbnRDYXJvdXNlbC5maW5kKCcuZmxpY2tpdHktdmlld3BvcnQnKTtcbiAgJHByZXZCdXR0b24uYWRkKCRuZXh0QnV0dG9uKS53cmFwQWxsKCc8ZGl2IGNsYXNzPVwiZmxpY2tpdHktYnV0dG9ucy13cmFwcGVyXCI+PC9kaXY+Jyk7XG4gICRwcmV2QnV0dG9uLmluc2VydEFmdGVyKCRuZXh0QnV0dG9uKTsgLy8gRmxpcCB0aGUgdGFiYmluZyBvcmRlciBzbyB0aGF0IHRoZSBuZXh0IGJ1dHRvbiBjb21lcyBmaXJzdCgpXG4gICRjdXJyZW50Q2Fyb3VzZWwuZmluZCgnLmZsaWNraXR5LWJ1dHRvbnMtd3JhcHBlcicpLmluc2VydEJlZm9yZSgkdmlld3BvcnQpOyAvLyBNb3ZlIHRoZSBidXR0b25zIGJlZm9yZSB0aGUgY29udGVudCBpbiB0aGUgdGFiYmluZyBvcmRlclxuICAkY3VycmVudENhcm91c2VsLnBhcmVudCgpLmF0dHIoJ2FyaWEtbGFiZWwnLCAnY2Fyb3VzZWwnKS5hdHRyKCdyb2xlJywgJ3JlZ2lvbicpO1xufVxuZnVuY3Rpb24gY2Fyb3VzZWxUYWJiaW5nQ29udHJvbCgkY3VycmVudENhcm91c2VsLCBpbmRleCwgY2Fyb3VzZWxTbGlkZUNsYXNzKSB7XG4gIGlmICghJGN1cnJlbnRDYXJvdXNlbC5sZW5ndGgpIHJldHVybjtcbiAgdmFyIGNhcm91c2VsU2xpZGVDbGFzcyA9IHR5cGVvZiBjYXJvdXNlbFNsaWRlQ2xhc3MgIT09ICd1bmRlZmluZWQnID8gY2Fyb3VzZWxTbGlkZUNsYXNzIDogJy5zbGlkZScsXG4gICAgJHNsaWRlcyA9ICRjdXJyZW50Q2Fyb3VzZWwuZmluZChjYXJvdXNlbFNsaWRlQ2xhc3MpLFxuICAgICRzbGlkZXNTZWxlY3RlZCA9ICRjdXJyZW50Q2Fyb3VzZWwuZmluZChjYXJvdXNlbFNsaWRlQ2xhc3MgKyAnLmlzLXNlbGVjdGVkJyksXG4gICAgJHNsaWRlTGlua3MgPSAkc2xpZGVzLmZpbmQoJ2EsIGJ1dHRvbiwgaW5wdXQ6bm90KFt0eXBlPVwiaGlkZGVuXCJdKSwgdGV4dGFyZWEsIHNlbGVjdCcpLFxuICAgICRwYWdlRG90V3JhcHBlciA9ICRjdXJyZW50Q2Fyb3VzZWwuZmluZCgnLmZsaWNraXR5LXBhZ2UtZG90cy13cmFwcGVyJyk7XG4gICRzbGlkZUxpbmtzLmF0dHIoJ3RhYmluZGV4JywgJy0xJyk7XG4gICRzbGlkZXNTZWxlY3RlZC5maW5kKCdhLCBidXR0b24sIGlucHV0Om5vdChbdHlwZT1cImhpZGRlblwiXSksIHRleHRhcmVhLCBzZWxlY3QnKS5yZW1vdmVBdHRyKCd0YWJpbmRleCcpO1xuICAkcGFnZURvdFdyYXBwZXIuZmluZCgnLmZsaWNraXR5LXBhZ2UtZG90c19fYnV0dG9uJykucmVtb3ZlQXR0cignZGlzYWJsZWQgdGFiaW5kZXgnKTtcbiAgJHBhZ2VEb3RXcmFwcGVyLmZpbmQoJy5kb3QuaXMtc2VsZWN0ZWQgLmZsaWNraXR5LXBhZ2UtZG90c19fYnV0dG9uJykuYXR0cih7XG4gICAgJ2Rpc2FibGVkJzogJycsXG4gICAgJ3RhYmluZGV4JzogLTFcbiAgfSk7XG59XG5cbi8qXG4gKiBJZiB1cGRhdGUgaXMgZmFsc2UgKGRlZmF1bHQpLCBjcmVhdGUgYSBuZXcgYXJpYS1saXZlIHJlZ2lvbiBmb3IgdGhlIGNhcm91c2VsLCBvciByZS11c2Ugb25lIHRoYXQgaXMgaW4gdGhlIG1hcmt1cCB3aXRoIHRoZSBjbGFzc25hbWUgLmpzLWFyaWEtbGl2ZVxuICogSWYgdXBkYXRlIGlzIHNldCB0byB0cnVlIHRoZW4gYW1lbmQgdGhlIGFyaWEtbGl2ZSBtZXNzYWdlIHRvIHJlYWQgXCJOb3cgdmlld2luZyBzbGlkZSBYIG9mIFhcIlxuICpcbiovXG5mdW5jdGlvbiBjYXJvdXNlbEFyaWFMaXZlKCkge1xuICB2YXIgdXBkYXRlID0gYXJndW1lbnRzLmxlbmd0aCA+IDAgJiYgYXJndW1lbnRzWzBdICE9PSB1bmRlZmluZWQgPyBhcmd1bWVudHNbMF0gOiBmYWxzZTtcbiAgdmFyICRhcmlhTGl2ZSA9IGFyZ3VtZW50cy5sZW5ndGggPiAxID8gYXJndW1lbnRzWzFdIDogdW5kZWZpbmVkO1xuICB2YXIgY2Fyb3VzZWxOYW1lID0gYXJndW1lbnRzLmxlbmd0aCA+IDIgPyBhcmd1bWVudHNbMl0gOiB1bmRlZmluZWQ7XG4gIHZhciBjYXJvdXNlbElkID0gYXJndW1lbnRzLmxlbmd0aCA+IDMgPyBhcmd1bWVudHNbM10gOiB1bmRlZmluZWQ7XG4gIHZhciAkY3VycmVudENhcm91c2VsID0gYXJndW1lbnRzLmxlbmd0aCA+IDQgPyBhcmd1bWVudHNbNF0gOiB1bmRlZmluZWQ7XG4gIHZhciBzbGlkZUNvdW50ID0gYXJndW1lbnRzLmxlbmd0aCA+IDUgPyBhcmd1bWVudHNbNV0gOiB1bmRlZmluZWQ7XG4gIHZhciBmbGt0eVN0YW5kYXJkID0gYXJndW1lbnRzLmxlbmd0aCA+IDYgPyBhcmd1bWVudHNbNl0gOiB1bmRlZmluZWQ7XG4gIGlmICghJGN1cnJlbnRDYXJvdXNlbC5sZW5ndGggfHwgc2xpZGVDb3VudCA8IDIgfHwgdHlwZW9mIGNhcm91c2VsTmFtZSA9PT0gJ3VuZGVmaW5lZCcpIHJldHVybjtcbiAgaWYgKCF1cGRhdGUpIHtcbiAgICAvLyBJZiBhcmlhIGxpdmUgZWxlbWVudCBpcyBkZXRlY3RlZCBpbiB0aGUgbWFya3VwLCB1c2UgdGhhdC4gT3RoZXJ3aXNlIGNyZWF0ZSBvbmUuXG4gICAgaWYgKCEkYXJpYUxpdmUubGVuZ3RoKSB7XG4gICAgICAkYXJpYUxpdmUgPSAkKCc8ZGl2IGNsYXNzPVwiY2Fyb3VzZWxfX2FyaWEtbGl2ZSBqcy1hcmlhLWxpdmVcIiBpZD1cInNsaWRlc2hvdy0nICsgY2Fyb3VzZWxJZCArICdcIiBhcmlhLWxpdmU9XCJwb2xpdGVcIiBhcmlhLWF0b21pYz1cInRydWVcIiByb2xlPVwic3RhdHVzXCI+Tm93IHZpZXdpbmcgc2xpZGUgPHNwYW4gY2xhc3M9XCJqcy1hcmlhLWxpdmVfX3RleHRcIj4xIG9mICcgKyBzbGlkZUNvdW50ICsgJzwvc3Bhbj46ICcgKyBjYXJvdXNlbE5hbWUgKyAnPC9kaXY+Jyk7XG4gICAgICAkY3VycmVudENhcm91c2VsLnByZXBlbmQoJGFyaWFMaXZlKTtcbiAgICB9XG4gICAgcmV0dXJuICRhcmlhTGl2ZTtcbiAgfVxuICBpZiAodHlwZW9mIGZsa3R5U3RhbmRhcmQgPT0gJ3VuZGVmaW5lZCcpIHJldHVybiAkYXJpYUxpdmU7XG4gICRhcmlhTGl2ZS5maW5kKCcuanMtYXJpYS1saXZlX190ZXh0JykuaHRtbChmbGt0eVN0YW5kYXJkLnNlbGVjdGVkSW5kZXggKyAxICsgJyBvZiAnICsgZmxrdHlTdGFuZGFyZC5zbGlkZXMubGVuZ3RoKTtcbiAgcmV0dXJuICRhcmlhTGl2ZTtcbn1cbmZ1bmN0aW9uIGNhcm91c2VsSW5pdChjYXJvdXNlbENsYXNzLCBjYXJvdXNlbFNsaWRlQ2xhc3MpIHtcbiAgdmFyICRjYXJvdXNlbHMgPSAkKGNhcm91c2VsQ2xhc3MpLFxuICAgIGNhcm91c2VsU2xpZGVDbGFzcyA9IHR5cGVvZiBjYXJvdXNlbFNsaWRlQ2xhc3MgIT09ICd1bmRlZmluZWQnID8gY2Fyb3VzZWxTbGlkZUNsYXNzIDogJy5zbGlkZSc7XG4gIGlmICghJGNhcm91c2Vscy5sZW5ndGgpIHJldHVybjtcbiAgJGNhcm91c2Vscy5lYWNoKGZ1bmN0aW9uIChpbmRleCkge1xuICAgIHZhciAkY3VycmVudENhcm91c2VsID0gJCh0aGlzKSxcbiAgICAgIGNhcm91c2VsSWQgPSBpbmRleCArIDEsXG4gICAgICBzbGlkZUNvdW50ID0gJGN1cnJlbnRDYXJvdXNlbC5maW5kKGNhcm91c2VsU2xpZGVDbGFzcykubGVuZ3RoLFxuICAgICAgYXV0b1BsYXlTcGVlZCA9IHR5cGVvZiAkY3VycmVudENhcm91c2VsLmF0dHIoJ2RhdGEtY2Fyb3VzZWwtYXV0b3BsYXknKSAhPT0gJ3VuZGVmaW5lZCcgPyAkY3VycmVudENhcm91c2VsLmF0dHIoJ2RhdGEtY2Fyb3VzZWwtYXV0b3BsYXknKSA6IGZhbHNlLFxuICAgICAgYWRhcHRpdmVIZWlnaHQgPSB0eXBlb2YgJGN1cnJlbnRDYXJvdXNlbC5hdHRyKCdkYXRhLWNhcm91c2VsLWFkYXB0aXZlLWhlaWdodCcpICE9PSAndW5kZWZpbmVkJyA/ICRjdXJyZW50Q2Fyb3VzZWwuYXR0cignZGF0YS1jYXJvdXNlbC1hZGFwdGl2ZS1oZWlnaHQnKSA6IGZhbHNlLFxuICAgICAgc2hvd0RvdHMgPSAkY3VycmVudENhcm91c2VsLmF0dHIoJ2RhdGEtY2Fyb3VzZWwtZG90cycpID09PSAnZmFsc2UnID8gZmFsc2UgOiB0cnVlLFxuICAgICAgc2hvd0Fycm93cyA9ICRjdXJyZW50Q2Fyb3VzZWwuYXR0cignZGF0YS1jYXJvdXNlbC1hcnJvd3MnKSA9PT0gJ2ZhbHNlJyA/IGZhbHNlIDogdHJ1ZSxcbiAgICAgIGRyYWdnYWJsZSA9ICRjdXJyZW50Q2Fyb3VzZWwuYXR0cignZGF0YS1jYXJvdXNlbC1kcmFnZ2FibGUnKSA9PT0gJ2ZhbHNlJyA/IGZhbHNlIDogdHJ1ZSxcbiAgICAgICRhcmlhTGl2ZSA9ICRjdXJyZW50Q2Fyb3VzZWwuZmluZCgnLmpzLWFyaWEtbGl2ZScpO1xuICAgIGlmICgkY3VycmVudENhcm91c2VsLnBhcmVudCgnY29kZScpLmxlbmd0aCB8fCAkY3VycmVudENhcm91c2VsLnBhcmVudCgncHJlJykubGVuZ3RoKSByZXR1cm47XG4gICAgaWYgKHR5cGVvZiAkY3VycmVudENhcm91c2VsLmF0dHIoJ2RhdGEtY2Fyb3VzZWwtdGl0bGUnKSA9PT0gJ3VuZGVmaW5lZCcpIHtcbiAgICAgIHZhciBmYWxsYmFja1RpdGxlID0gJGN1cnJlbnRDYXJvdXNlbC5hZGQoJGN1cnJlbnRDYXJvdXNlbC5jbG9zZXN0KCcud2lkZ2V0JykpLmZpbmQoJ2gxLCBoMiwgLndpZGdldF9faGVhZGluZycpLmZpcnN0KCkudGV4dCgpLnRyaW0oKTtcbiAgICAgIHZhciBjYXJvdXNlbE5hbWUgPSB0eXBlb2YgZmFsbGJhY2tUaXRsZSA9PT0gJ3VuZGVmaW5lZCcgPyAnU2xpZGVzaG93ICcgKyBjYXJvdXNlbElkIDogZmFsbGJhY2tUaXRsZTtcbiAgICB9IGVsc2Uge1xuICAgICAgdmFyIGNhcm91c2VsTmFtZSA9ICRjdXJyZW50Q2Fyb3VzZWwuYXR0cignZGF0YS1jYXJvdXNlbC10aXRsZScpO1xuICAgIH1cbiAgICBpZiAoc2xpZGVDb3VudCA8IDIpIHJldHVybjtcbiAgICAkYXJpYUxpdmUgPSBjYXJvdXNlbEFyaWFMaXZlKGZhbHNlLCAkYXJpYUxpdmUsIGNhcm91c2VsTmFtZSwgY2Fyb3VzZWxJZCwgJGN1cnJlbnRDYXJvdXNlbCwgc2xpZGVDb3VudCk7XG4gICAgJGN1cnJlbnRDYXJvdXNlbC5vbigncmVhZHkuZmxpY2tpdHknLCBmdW5jdGlvbiAoKSB7XG4gICAgICB3cmFwRmxpY2tpdHlQYWdlRG90cygkY3VycmVudENhcm91c2VsLCBzaG93RG90cywgY2Fyb3VzZWxOYW1lKTtcbiAgICAgIHdyYXBGbGlja2l0eVByZXZOZXh0QnV0dG9ucygkY3VycmVudENhcm91c2VsLCBzaG93QXJyb3dzKTtcbiAgICAgIGNhcm91c2VsVGFiYmluZ0NvbnRyb2woJGN1cnJlbnRDYXJvdXNlbCwgMCwgY2Fyb3VzZWxTbGlkZUNsYXNzKTtcbiAgICB9KTtcbiAgICAkY3VycmVudENhcm91c2VsLm9uKCdzZWxlY3QuZmxpY2tpdHknLCBmdW5jdGlvbiAoZXZlbnQsIGluZGV4KSB7XG4gICAgICBjYXJvdXNlbFRhYmJpbmdDb250cm9sKCRjdXJyZW50Q2Fyb3VzZWwsIGluZGV4LCBjYXJvdXNlbFNsaWRlQ2xhc3MpO1xuICAgICAgJGFyaWFMaXZlID0gY2Fyb3VzZWxBcmlhTGl2ZSh0cnVlLCAkYXJpYUxpdmUsIGNhcm91c2VsTmFtZSwgY2Fyb3VzZWxJZCwgJGN1cnJlbnRDYXJvdXNlbCwgc2xpZGVDb3VudCwgZmxrdHlTdGFuZGFyZCk7XG5cbiAgICAgIC8vVXBkYXRlIHRleHQgbmF2IGlmIHByZXNlbnRcbiAgICAgIGlmICgkdGV4dE5hdmlnYXRpb25Db250YWluZXIpIHtcbiAgICAgICAgJCgkdGV4dE5hdmlnYXRpb24pLnJlbW92ZUNsYXNzKCdhY3RpdmUnKS5hdHRyKCdkaXNhYmxlZCcsIGZhbHNlKTtcbiAgICAgICAgJHRleHROYXZpZ2F0aW9uLmVxKGluZGV4KS5hZGRDbGFzcygnYWN0aXZlJykuYXR0cignZGlzYWJsZWQnLCB0cnVlKTtcbiAgICAgIH1cbiAgICB9KTtcblxuICAgIC8vQ2hlY2sgZm9yIHJlZHVjZWQgbW90aW9uXG4gICAgdmFyIHJlZHVjZWRNb3Rpb24gPSB3aW5kb3cubWF0Y2hNZWRpYSgnKHByZWZlcnMtcmVkdWNlZC1tb3Rpb246IHJlZHVjZSknKSA9PT0gdHJ1ZSB8fCB3aW5kb3cubWF0Y2hNZWRpYSgnKHByZWZlcnMtcmVkdWNlZC1tb3Rpb246IHJlZHVjZSknKS5tYXRjaGVzID09PSB0cnVlO1xuICAgICRjdXJyZW50Q2Fyb3VzZWwuZmxpY2tpdHkoe1xuICAgICAgYWNjZXNzaWJpbGl0eTogZmFsc2UsXG4gICAgICBhZGFwdGl2ZUhlaWdodDogYWRhcHRpdmVIZWlnaHQsXG4gICAgICBhdXRvUGxheTogYXV0b1BsYXlTcGVlZCxcbiAgICAgIGNlbGxTZWxlY3RvcjogY2Fyb3VzZWxTbGlkZUNsYXNzLFxuICAgICAgZHJhZ2dhYmxlOiBkcmFnZ2FibGUsXG4gICAgICBmcmljdGlvbjogcmVkdWNlZE1vdGlvbiA/IDAuMTUgOiAwLjgsXG4gICAgICBpbWFnZXNMb2FkZWQ6IHRydWUsXG4gICAgICBwYWdlRG90czogc2hvd0RvdHMsXG4gICAgICBwcmV2TmV4dEJ1dHRvbnM6IHNob3dBcnJvd3MsXG4gICAgICBzZWxlY3RlZEF0dHJhY3Rpb246IHJlZHVjZWRNb3Rpb24gPyAwLjAxIDogMC4yLFxuICAgICAgd3JhcEFyb3VuZDogdHJ1ZVxuICAgIH0pO1xuICAgIHZhciBmbGt0eVN0YW5kYXJkID0gJGN1cnJlbnRDYXJvdXNlbC5kYXRhKCdmbGlja2l0eScpLFxuICAgICAgJGZsaWNraXR5U2xpZGVyID0gJGN1cnJlbnRDYXJvdXNlbC5maW5kKCcuZmxpY2tpdHktc2xpZGVyJyksXG4gICAgICAkc2xpZGVMaW5rcyA9ICRjdXJyZW50Q2Fyb3VzZWwuZmluZCgnYSwgaWZyYW1lJyk7XG4gICAgZmxpY2tpdHlQYWdpbmF0aW9uVGV4dCgkY3VycmVudENhcm91c2VsLCBjYXJvdXNlbE5hbWUsIGF1dG9QbGF5U3BlZWQpO1xuICAgICRjdXJyZW50Q2Fyb3VzZWwuZmluZCgnLmNhcm91c2VsX19wbGF5LXBhdXNlJykub24oJ2NsaWNrJywgZnVuY3Rpb24gKGV2ZW50KSB7XG4gICAgICB2YXIgJHRoaXMgPSAkKHRoaXMpO1xuICAgICAgZXZlbnQucHJldmVudERlZmF1bHQoKTtcbiAgICAgIGlmICgkdGhpcy5oYXNDbGFzcygncGF1c2VkJykpIHtcbiAgICAgICAgJGN1cnJlbnRDYXJvdXNlbC5mbGlja2l0eSgncGxheVBsYXllcicpO1xuICAgICAgICAkdGhpcy5yZW1vdmVDbGFzcygncGF1c2VkJyk7XG4gICAgICAgICR0aGlzLmZpbmQoJy5wbGF5LXBhdXNlJykudGV4dCgnUGF1c2UnKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgICRjdXJyZW50Q2Fyb3VzZWwuZmxpY2tpdHkoJ3N0b3BQbGF5ZXInKTtcbiAgICAgICAgJHRoaXMuYWRkQ2xhc3MoJ3BhdXNlZCcpO1xuICAgICAgICAkdGhpcy5maW5kKCcucGxheS1wYXVzZScpLnRleHQoJ1BsYXknKTtcbiAgICAgIH1cbiAgICB9KTtcblxuICAgIC8vU2V0IHVwIGxpc3RlbmVycyBmb3IgdGhlIHRleHQgbmF2IGlmIGl0IGV4aXN0c1xuICAgIHZhciAkdGV4dE5hdmlnYXRpb25Db250YWluZXIgPSAkY3VycmVudENhcm91c2VsLnBhcmVudCgpLnBhcmVudCgpLmZpbmQoJy5mbGlja2l0eS10ZXh0LW5hdmlnYXRpb24nKTtcbiAgICB2YXIgJHRleHROYXZpZ2F0aW9uID0gJGN1cnJlbnRDYXJvdXNlbC5wYXJlbnQoKS5wYXJlbnQoKS5maW5kKCcuZmxpY2tpdHktdGV4dC1uYXZpZ2F0aW9uLS1saW5rJyk7XG4gICAgaWYgKCR0ZXh0TmF2aWdhdGlvbkNvbnRhaW5lci5sZW5ndGgpIHtcbiAgICAgICRjdXJyZW50Q2Fyb3VzZWwuYWRkQ2xhc3MoJ2Nhcm91c2VsLWhhcy10ZXh0LW5hdicpO1xuICAgIH1cbiAgICAkY3VycmVudENhcm91c2VsLmZpbmQoJy5mbGlja2l0eS1wcmV2LW5leHQtYnV0dG9uJykub24oJ2NsaWNrJywgZnVuY3Rpb24gKGV2ZW50KSB7XG4gICAgICBldmVudC5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgJGN1cnJlbnRDYXJvdXNlbC5mbGlja2l0eSgnc3RvcFBsYXllcicpO1xuICAgICAgJGN1cnJlbnRDYXJvdXNlbC5maW5kKCcuY2Fyb3VzZWxfX3BsYXktcGF1c2UnKS5hZGRDbGFzcygncGF1c2VkJyk7XG4gICAgICAkY3VycmVudENhcm91c2VsLmZpbmQoJy5jYXJvdXNlbF9fcGxheS1wYXVzZScpLmZpbmQoJy5wbGF5LXBhdXNlJykudGV4dCgnUGxheScpO1xuICAgIH0pO1xuICAgICRjdXJyZW50Q2Fyb3VzZWwuZmluZCgnLmZsaWNraXR5LXBhZ2UtZG90cy13cmFwcGVyJykucHJlcGVuZCgkdGV4dE5hdmlnYXRpb25Db250YWluZXIpO1xuICAgICR0ZXh0TmF2aWdhdGlvbi5lYWNoKGZ1bmN0aW9uIChpbmRleCkge1xuICAgICAgdmFyICRpbmRleCA9IGluZGV4O1xuICAgICAgdmFyICRjdXJyZW50VGV4dE5hdmlnYXRpb25JdGVtID0gJCh0aGlzKTtcbiAgICAgICRjdXJyZW50VGV4dE5hdmlnYXRpb25JdGVtLm9uKCdjbGljaycsIGZ1bmN0aW9uICgpIHtcbiAgICAgICAgJGN1cnJlbnRDYXJvdXNlbC5mbGlja2l0eSgnc2VsZWN0JywgJGluZGV4KTtcbiAgICAgICAgJCgkdGV4dE5hdmlnYXRpb24pLnJlbW92ZUNsYXNzKCdhY3RpdmUnKS5hdHRyKCdkaXNhYmxlZCcsIGZhbHNlKTtcbiAgICAgICAgJGN1cnJlbnRUZXh0TmF2aWdhdGlvbkl0ZW0uYWRkQ2xhc3MoJ2FjdGl2ZScpLmF0dHIoJ2Rpc2FibGVkJywgdHJ1ZSk7XG4gICAgICB9KTtcbiAgICB9KTtcbiAgfSk7XG59XG47IiwiXCJ1c2Ugc3RyaWN0XCI7XG5cbmZ1bmN0aW9uIGFjY2Vzc2libGVUYWJsZXMoKSB7XG4gICRzaXRlTWFpbi5maW5kKCd0YWJsZTpub3QoLmNhbGVuZGFyX190YWJsZSk6bm90KC5mb3JtX19tYXRyaXgpOm5vdCguZGF0YS10YWJsZSknKS5lYWNoKGZ1bmN0aW9uIChpbmRleCkge1xuICAgIHZhciAkdGFibGUgPSAkKHRoaXMpO1xuICAgIHZhciAkY2FwdGlvbiA9ICQodGhpcykuZmluZCgnY2FwdGlvbicpLmh0bWwoKTtcbiAgICB2YXIgdXVpZCA9IE1hdGguZmxvb3IoTWF0aC5yYW5kb20oKSAqIDEwMDAwMCk7XG5cbiAgICAvLyBDaGVjayBpZiB3ZSBkb24ndCBoYXZlIGEgdXNlciBhZGRlZCBjYXB0aW9uXG4gICAgaWYgKCRjYXB0aW9uKSB7XG4gICAgICAkdGFibGUuZmluZCgnY2FwdGlvbicpLmF0dHIoJ2lkJywgdXVpZCk7XG4gICAgICAkdGFibGUud3JhcCgnPGRpdiBjbGFzcz1cInRhYmxlLXdyYXBwZXJcIiByb2xlPVwicmVnaW9uXCIgYXJpYS1sYWJlbGxlZGJ5PVwiJyArIHV1aWQgKyAnXCIgdGFiaW5kZXg9XCIwXCI+PC9kaXY+Jyk7XG4gICAgfSBlbHNlIHtcbiAgICAgICR0YWJsZS53cmFwKCc8ZGl2IGNsYXNzPVwidGFibGUtd3JhcHBlclwiIHJvbGU9XCJyZWdpb25cIiB0YWJpbmRleD1cIjBcIj48L2Rpdj4nKTtcbiAgICB9XG4gIH0pO1xufSIsIlwidXNlIHN0cmljdFwiO1xuXG52YXIgQnJvd3NlckRldGVjdCA9IHtcbiAgaW5pdDogZnVuY3Rpb24gaW5pdCgpIHtcbiAgICB0aGlzLmJyb3dzZXIgPSB0aGlzLnNlYXJjaFN0cmluZyh0aGlzLmRhdGFCcm93c2VyKSB8fCBcIk90aGVyXCI7XG4gICAgdGhpcy52ZXJzaW9uID0gdGhpcy5zZWFyY2hWZXJzaW9uKG5hdmlnYXRvci51c2VyQWdlbnQpIHx8IHRoaXMuc2VhcmNoVmVyc2lvbihuYXZpZ2F0b3IuYXBwVmVyc2lvbikgfHwgXCJVbmtub3duXCI7XG4gIH0sXG4gIHNlYXJjaFN0cmluZzogZnVuY3Rpb24gc2VhcmNoU3RyaW5nKGRhdGEpIHtcbiAgICBmb3IgKHZhciBpID0gMDsgaSA8IGRhdGEubGVuZ3RoOyBpKyspIHtcbiAgICAgIHZhciBkYXRhU3RyaW5nID0gZGF0YVtpXS5zdHJpbmc7XG4gICAgICB0aGlzLnZlcnNpb25TZWFyY2hTdHJpbmcgPSBkYXRhW2ldLnN1YlN0cmluZztcbiAgICAgIGlmIChkYXRhU3RyaW5nLmluZGV4T2YoZGF0YVtpXS5zdWJTdHJpbmcpICE9PSAtMSkge1xuICAgICAgICByZXR1cm4gZGF0YVtpXS5pZGVudGl0eTtcbiAgICAgIH1cbiAgICB9XG4gIH0sXG4gIHNlYXJjaFZlcnNpb246IGZ1bmN0aW9uIHNlYXJjaFZlcnNpb24oZGF0YVN0cmluZykge1xuICAgIHZhciBpbmRleCA9IGRhdGFTdHJpbmcuaW5kZXhPZih0aGlzLnZlcnNpb25TZWFyY2hTdHJpbmcpO1xuICAgIGlmIChpbmRleCA9PT0gLTEpIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgdmFyIHJ2ID0gZGF0YVN0cmluZy5pbmRleE9mKFwicnY6XCIpO1xuICAgIGlmICh0aGlzLnZlcnNpb25TZWFyY2hTdHJpbmcgPT09IFwiVHJpZGVudFwiICYmIHJ2ICE9PSAtMSkge1xuICAgICAgcmV0dXJuIHBhcnNlRmxvYXQoZGF0YVN0cmluZy5zdWJzdHJpbmcocnYgKyAzKSk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHJldHVybiBwYXJzZUZsb2F0KGRhdGFTdHJpbmcuc3Vic3RyaW5nKGluZGV4ICsgdGhpcy52ZXJzaW9uU2VhcmNoU3RyaW5nLmxlbmd0aCArIDEpKTtcbiAgICB9XG4gIH0sXG4gIGRhdGFCcm93c2VyOiBbe1xuICAgIHN0cmluZzogbmF2aWdhdG9yLnVzZXJBZ2VudCxcbiAgICBzdWJTdHJpbmc6IFwiRWRnZVwiLFxuICAgIGlkZW50aXR5OiBcIk1TIEVkZ2VcIlxuICB9LCB7XG4gICAgc3RyaW5nOiBuYXZpZ2F0b3IudXNlckFnZW50LFxuICAgIHN1YlN0cmluZzogXCJNU0lFXCIsXG4gICAgaWRlbnRpdHk6IFwiRXhwbG9yZXJcIlxuICB9LCB7XG4gICAgc3RyaW5nOiBuYXZpZ2F0b3IudXNlckFnZW50LFxuICAgIHN1YlN0cmluZzogXCJUcmlkZW50XCIsXG4gICAgaWRlbnRpdHk6IFwiRXhwbG9yZXJcIlxuICB9LCB7XG4gICAgc3RyaW5nOiBuYXZpZ2F0b3IudXNlckFnZW50LFxuICAgIHN1YlN0cmluZzogXCJGaXJlZm94XCIsXG4gICAgaWRlbnRpdHk6IFwiRmlyZWZveFwiXG4gIH0sIHtcbiAgICBzdHJpbmc6IG5hdmlnYXRvci51c2VyQWdlbnQsXG4gICAgc3ViU3RyaW5nOiBcIk9wZXJhXCIsXG4gICAgaWRlbnRpdHk6IFwiT3BlcmFcIlxuICB9LCB7XG4gICAgc3RyaW5nOiBuYXZpZ2F0b3IudXNlckFnZW50LFxuICAgIHN1YlN0cmluZzogXCJPUFJcIixcbiAgICBpZGVudGl0eTogXCJPcGVyYVwiXG4gIH0sIHtcbiAgICBzdHJpbmc6IG5hdmlnYXRvci51c2VyQWdlbnQsXG4gICAgc3ViU3RyaW5nOiBcIkNocm9tZVwiLFxuICAgIGlkZW50aXR5OiBcIkNocm9tZVwiXG4gIH0sIHtcbiAgICBzdHJpbmc6IG5hdmlnYXRvci51c2VyQWdlbnQsXG4gICAgc3ViU3RyaW5nOiBcIlNhZmFyaVwiLFxuICAgIGlkZW50aXR5OiBcIlNhZmFyaVwiXG4gIH1dXG59O1xuQnJvd3NlckRldGVjdC5pbml0KCk7XG5pZiAoQnJvd3NlckRldGVjdC5icm93c2VyID09ICdTYWZhcmknKSB7XG4gIGRvY3VtZW50LmJvZHkuY2xhc3NMaXN0LmFkZCgnaXMtc2FmYXJpJyk7XG59IGVsc2UgaWYgKEJyb3dzZXJEZXRlY3QuYnJvd3NlciA9PSAnRXhwbG9yZXInKSB7XG4gIGRvY3VtZW50LmJvZHkuY2xhc3NMaXN0LmFkZCgnaXMtaWUnKTtcbn0iLCJcInVzZSBzdHJpY3RcIjtcblxuZnVuY3Rpb24gZGF0ZUlucHV0UG9seWZpbGxTaXRlaW1wcm92ZUZpeGVzKCkge1xuICBpZiAoISRmb3Jtcy5sZW5ndGggfHwgISRib2R5Lmxlbmd0aCkgcmV0dXJuO1xuICB2YXIgJHBvbHlmaWxsV3JhcHBlciA9ICRib2R5LmZpbmQoJ2RhdGUtaW5wdXQtcG9seWZpbGwnKTtcbiAgaWYgKCEkcG9seWZpbGxXcmFwcGVyLmxlbmd0aCkgcmV0dXJuO1xuICB2YXIgJHllYXJTZWxlY3QgPSAkcG9seWZpbGxXcmFwcGVyLmZpbmQoJy55ZWFyU2VsZWN0JyksXG4gICAgJHllYXJTZWxlY3RXcmFwcGVyID0gJHllYXJTZWxlY3QuY2xvc2VzdCgnLnllYXJTZWxlY3Qtd3JhcHBlcicpLFxuICAgICRtb250aFNlbGVjdCA9ICRwb2x5ZmlsbFdyYXBwZXIuZmluZCgnLm1vbnRoU2VsZWN0JyksXG4gICAgJG1vbnRoU2VsZWN0V3JhcHBlciA9ICRtb250aFNlbGVjdC5jbG9zZXN0KCcubW9udGhTZWxlY3Qtd3JhcHBlcicpO1xuICBpZiAodHlwZW9mICR5ZWFyU2VsZWN0ICE9PSAndW5kZWZpbmVkJykge1xuICAgICR5ZWFyU2VsZWN0LmF0dHIoJ2lkJywgJ2RhdGUtaW5wdXQtcG9seWZpbGwteWVhci1zZWxlY3QnKTtcbiAgICAkeWVhclNlbGVjdFdyYXBwZXIucHJlcGVuZCgnPGxhYmVsIGNsYXNzPVwidmlzdWFsbHktaGlkZGVuXCIgZm9yPVwiZGF0ZS1pbnB1dC1wb2x5ZmlsbC15ZWFyLXNlbGVjdFwiPlNlbGVjdCBZZWFyPC9sYWJlbD4nKTtcbiAgfVxuICBpZiAodHlwZW9mICRtb250aFNlbGVjdCAhPT0gJ3VuZGVmaW5lZCcpIHtcbiAgICAkbW9udGhTZWxlY3QuYXR0cignaWQnLCAnZGF0ZS1pbnB1dC1wb2x5ZmlsbC1tb250aC1zZWxlY3QnKTtcbiAgICAkbW9udGhTZWxlY3RXcmFwcGVyLnByZXBlbmQoJzxsYWJlbCBjbGFzcz1cInZpc3VhbGx5LWhpZGRlblwiIGZvcj1cImRhdGUtaW5wdXQtcG9seWZpbGwtbW9udGgtc2VsZWN0XCI+U2VsZWN0IE1vbnRoPC9sYWJlbD4nKTtcbiAgfVxuICAkcG9seWZpbGxXcmFwcGVyLmFwcGVuZFRvKCQoc2l0ZS5oZWFkZXIpKTtcbn1cbihmdW5jdGlvbiBkYXRlSW5wdXRGb3JtYXQoKSB7XG4gIGlmIChNb2Rlcm5penIuaW5wdXR0eXBlcy5kYXRlKSByZXR1cm47XG4gIHZhciBkYXRlRm9ybWF0ID0gJ3l5eXktbW0tZGQnLFxuICAgICRmb3JtRGF0ZU5vdGUgPSAnPHNwYW4gY2xhc3M9XCJmb3JtX19leHBlY3RlZC1mb3JtYXRcIj48c3BhbiBjbGFzcz1cInZpc3VhbGx5LWhpZGRlblwiPkRhdGUgZm9ybWF0OiA8L3NwYW4+PHNwYW4gY2xhc3M9XCJmb3JtX192YWxpZC1mb3JtYXRcIj4nICsgZGF0ZUZvcm1hdCArICc8L3NwYW4+PC9zcGFuPic7XG4gIGZ1bmN0aW9uIHVwZGF0ZURhdGVGb3JtYXQoKSB7XG4gICAgJGZvcm1zLmZpbmQoJ1t0eXBlPVwiZGF0ZVwiXScpLmVhY2goZnVuY3Rpb24gKCkge1xuICAgICAgdmFyICR0aGlzRGF0ZUZpZWxkID0gJCh0aGlzKSxcbiAgICAgICAgdmFsdWUgPSAkdGhpc0RhdGVGaWVsZC52YWwoKSxcbiAgICAgICAgbmV3VmFsdWUsXG4gICAgICAgIGV4cGVjdGVkRm9ybWF0UmVnRXggPSAvXihbMC0yXVswLTldfCgzKVswLTFdKShcXC8pKCgoMClbMC05XSl8KCgxKVswLTJdKSkoXFwvKVxcZHs0fSQvLFxuICAgICAgICBpc0V4cGVjdGVkRm9ybWF0ID0gZXhwZWN0ZWRGb3JtYXRSZWdFeC50ZXN0KHZhbHVlKTtcbiAgICAgIGlmIChpc0V4cGVjdGVkRm9ybWF0ICYmIHZhbHVlICE9PSBudWxsKSB7XG4gICAgICAgIHZhciBkYXRlID0gdmFsdWUuc3BsaXQoXCIvXCIpLFxuICAgICAgICAgIGRheSA9IGRhdGVbMF0sXG4gICAgICAgICAgbW9udGggPSBkYXRlWzFdLFxuICAgICAgICAgIHllYXIgPSBkYXRlWzJdO1xuICAgICAgICBuZXdWYWx1ZSA9IHllYXIgKyAnLScgKyBtb250aCArICctJyArIGRheTtcbiAgICAgICAgJHRoaXNEYXRlRmllbGQudmFsKG5ld1ZhbHVlKTtcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuICAkZm9ybXMuZmluZCgnW3R5cGU9XCJkYXRlXCJdJykuZWFjaChmdW5jdGlvbiAoKSB7XG4gICAgdmFyICRmb3JtRmllbGQgPSAkKHRoaXMpLFxuICAgICAgJGRhdGVGaWVsZElEID0gJGZvcm1GaWVsZC5hdHRyKCdpZCcpLFxuICAgICAgJGZvcm1Db21wb25lbnQgPSAkZm9ybUZpZWxkLmNsb3Nlc3QoJy5mb3JtX19jb21wb25lbnQnLCAnLmZvcm1fX2NvbnRyb2wnKSxcbiAgICAgICRmb3JtSGVscCA9ICRmb3JtQ29tcG9uZW50LmZpbmQoJy5mb3JtX19oZWxwJyk7XG5cbiAgICAvLyBTZXQgZGF0ZSBmb3JtYXQgZm9yIHBvbHlmaWxsIHRvIGh1bWFuIHJlYWRhYmxlXG4gICAgJGZvcm1GaWVsZC5hdHRyKHtcbiAgICAgICdhcmlhLWRlc2NyaWJlZGJ5JzogJ2hlbHBfdGV4dF8nICsgJGRhdGVGaWVsZElEXG4gICAgfSk7XG4gICAgJGZvcm1GaWVsZC5vbignY2hhbmdlJywgZnVuY3Rpb24gKCkge1xuICAgICAgdXBkYXRlRGF0ZUZvcm1hdCgpO1xuICAgIH0pO1xuICAgIGlmICgkZm9ybUNvbXBvbmVudC5maW5kKCcuZm9ybV9fZXhwZWN0ZWQtZm9ybWF0JykubGVuZ3RoIHx8ICRmb3JtSGVscC50ZXh0KCkudG9Mb3dlckNhc2UoKS5pbmRleE9mKGRhdGVGb3JtYXQpICE9PSAtMSkge1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAoJGZvcm1IZWxwLmxlbmd0aCkge1xuICAgICAgdmFyICRmb3JtYXRJbm5lcldyYXBwZXIgPSAnPHNwYW4gY2xhc3M9XCJmb3JtX19leHBlY3RlZC1mb3JtYXQtaW5uZXItd3JhcHBlclwiPicgKyAkZm9ybURhdGVOb3RlICsgJzwvc3Bhbj4nO1xuICAgICAgaWYgKCRmb3JtSGVscC50ZXh0KCkgPT09ICdkZC9tbS95eXl5Jykge1xuICAgICAgICAkZm9ybUhlbHAuaHRtbCgkZm9ybWF0SW5uZXJXcmFwcGVyKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgICRmb3JtSGVscC5hcHBlbmQoJyAnICsgJGZvcm1hdElubmVyV3JhcHBlcik7XG4gICAgICB9XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgICRmb3JtQ29tcG9uZW50LmFwcGVuZCgnPHNwYW4gY2xhc3M9XCJmb3JtX19oZWxwXCIgaWQ9XCJoZWxwX3RleHRfJyArICRkYXRlRmllbGRJRCArICdcIj4nICsgJGZvcm1EYXRlTm90ZSArICc8L3NwYW4+Jyk7XG4gIH0pO1xuICAkZm9ybXMuZWFjaChmdW5jdGlvbiAoKSB7XG4gICAgJCh0aGlzKS5zdWJtaXQoZnVuY3Rpb24gKCkge1xuICAgICAgdXBkYXRlRGF0ZUZvcm1hdCgpO1xuICAgIH0pO1xuICB9KTtcbn0pKCk7IiwiJ3VzZSBzdHJpY3QnO1xuXG4oZnVuY3Rpb24gKCQpIHtcbiAgLy8gT24gZG9jdW1lbnQgcmVhZHkuLi5cbiAgZG9jdW1lbnQuYWRkRXZlbnRMaXN0ZW5lcihcIkRPTUNvbnRlbnRMb2FkZWRcIiwgZnVuY3Rpb24gKCkge1xuICAgIHNldFNpdGVNaW5IZWlnaHQoKTtcbiAgICBpbml0QTExeVRvZ2dsZSgpO1xuICAgIG5hdmlnYXRpb24udG9nZ2xlKG1lbnUpO1xuXG4gICAgLy8gTGluZSBvZiBqYXZhc2NyaXB0IGZvciB0ZXN0aW5nIHRvIGNyZWF0ZSBhIGNvbnNvbGUgZXJyb3IgRE8gTk9UIE1FUkdFIFRISVMgRVZFUiFcbiAgICAkKCcjbGVtb25zJykuaHRtbCgnaGVsbG8gd29ybGQnKTtcbiAgICB0b2dnbGVNb2JpbGVTd2FwKG1lbnUubmF2aWdhdGlvbiwgbWVudS50b2dnbGUsIGJyZWFrcG9pbnRzLmxhcmdlKTtcbiAgICBhY2Nlc3NpYmxlVGFibGVzKCk7XG4gICAgaWYgKHNlYXJjaC50b2dnbGUgIT09IHVuZGVmaW5lZCkge1xuICAgICAgc2VhcmNoLnRvZ2dsZS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIGZ1bmN0aW9uICgpIHtcbiAgICAgICAgbmF2aWdhdGlvbi5zZWFyY2hUb2dnbGUoKTtcbiAgICAgIH0pO1xuICAgICAgc2VhcmNoLmNsb3NlLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgZnVuY3Rpb24gKCkge1xuICAgICAgICBuYXZpZ2F0aW9uLnNlYXJjaFRvZ2dsZSgpO1xuICAgICAgfSk7XG4gICAgfVxuXG4gICAgLy8gdGVtcG9yYXJ5IHNjcm9sbGVyIGZvciBtYXRyaXggdGFibGVcbiAgICAkKCcuZm9ybV9fbWF0cml4JykuZWFjaChmdW5jdGlvbiAoKSB7XG4gICAgICB2YXIgdGFibGUgPSAkKHRoaXMpO1xuICAgICAgJCh0aGlzKS53cmFwKCc8ZGl2IGNsYXNzPVwidGFibGUtd3JhcHBlci1tYXRyaXhcIj48L2Rpdj4nKS53cmFwKCc8ZGl2IGNsYXNzPVwic2Nyb2xsZXJcIj48L2Rpdj4nKTtcbiAgICAgIGlmICh0YWJsZS5vdXRlcldpZHRoKCkgPiB0YWJsZS5wYXJlbnQoKS5wYXJlbnQoKS5vdXRlcldpZHRoKCkpIHtcbiAgICAgICAgdGFibGUucGFyZW50KCkucGFyZW50KCkuYWRkQ2xhc3MoJ2hhcy1zY3JvbGwnKTtcbiAgICAgIH1cbiAgICAgICQod2luZG93KS5vbigncmVzaXplIG9yaWVudGF0aW9uY2hhbmdlJywgZnVuY3Rpb24gKCkge1xuICAgICAgICBpZiAodGFibGUub3V0ZXJXaWR0aCgpID4gdGFibGUucGFyZW50KCkucGFyZW50KCkub3V0ZXJXaWR0aCgpKSB7XG4gICAgICAgICAgdGFibGUucGFyZW50KCkucGFyZW50KCkuYWRkQ2xhc3MoJ2hhcy1zY3JvbGwnKTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICB0YWJsZS5wYXJlbnQoKS5wYXJlbnQoKS5yZW1vdmVDbGFzcygnaGFzLXNjcm9sbCcpO1xuICAgICAgICB9XG4gICAgICB9KTtcbiAgICB9KTtcblxuICAgIC8vU2VydmljZXMgd2lkZ2V0XG4gICAgLy93aWRnZXRTZXJ2aWNlcygpO1xuXG4gICAgLy8gIFJlLWZvY3VzIHRvIHRoZSBsYXN0IGxpbmsgaW4gdGhlIG1lbnUgb24gYmFjay10YWJcbiAgICAvLyAgQ2xvc2UgbWVudSB3aGVuIGVzYyBrZXkgaXMgcHJlc3NlZFxuICAgIC8vID09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09XG4gICAgdmFyICRtZW51Q2xvc2UgPSAkKG1lbnUudG9nZ2xlKTtcbiAgICB2YXIgJG5hdmlnYXRpb25MaW5rcyA9ICRuYXZpZ2F0aW9uLmZpbmQoJ2EnKTtcbiAgICB2YXIgJG5hdmlnYXRpb25MYXN0TGluayA9ICRuYXZpZ2F0aW9uTGlua3MubGFzdCgpO1xuICAgIHZhciAkc2VhcmNoVG9nZ2xlID0gJChzZWFyY2gudG9nZ2xlKTtcbiAgICB2YXIgJHNlYXJjaENsb3NlID0gJChzZWFyY2guY2xvc2UpO1xuICAgIHZhciAkc2VhcmNoTmF2ID0gJChzZWFyY2gubmF2aWdhdGlvbik7XG4gICAgdmFyICRzZWFyY2hCdG4gPSAkc2VhcmNoTmF2LmZpbmQoJy5mb3JtX19hcHBlbmQtZ3JvdXAgLmJ1dHRvbicpO1xuICAgIHZhciAkc2VhcmNoSW5wdXQgPSAkc2VhcmNoTmF2LmZpbmQoJy5mb3JtX19hcHBlbmQtZ3JvdXAgLmZvcm1fX2ZpZWxkJyk7XG4gICAgJGJvZHkub24oJ2tleWRvd24nLCBmdW5jdGlvbiAoZXZlbnQpIHtcbiAgICAgIGlmICgkbWVudUNsb3NlLmF0dHIoJ2FyaWEtZXhwYW5kZWQnKSA9PSAndHJ1ZScpIHtcbiAgICAgICAgaWYgKGV2ZW50LmtleUNvZGUgPT09IDkgJiYgJG1lbnVDbG9zZS5pcygnOmZvY3VzJykpIHtcbiAgICAgICAgICBpZiAoZXZlbnQuc2hpZnRLZXkpIHtcbiAgICAgICAgICAgIGV2ZW50LnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgICAgICAkbmF2aWdhdGlvbkxhc3RMaW5rLmZvY3VzKCk7XG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICAgIGlmIChldmVudC5rZXlDb2RlID09PSAyNykge1xuICAgICAgICAgICRtZW51Q2xvc2UuYXR0cignYXJpYS1leHBhbmRlZCcsICdmYWxzZScpO1xuICAgICAgICAgICRtZW51Q2xvc2UuZm9jdXMoKTtcbiAgICAgICAgICAkYm9keS5yZW1vdmVDbGFzcygnbWVudS1vcGVuJyk7XG4gICAgICAgICAgaWYgKHZlcmdlLnZpZXdwb3J0VygpID49IGJyZWFrcG9pbnRzLmxhcmdlKSB7XG4gICAgICAgICAgICAkbmF2aWdhdGlvbi5hdHRyKCdhcmlhLWhpZGRlbicsICdmYWxzZScpO1xuICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAkbmF2aWdhdGlvbi5hdHRyKCdhcmlhLWhpZGRlbicsICd0cnVlJyk7XG4gICAgICAgICAgfVxuICAgICAgICAgIHNldFRpbWVvdXQoZnVuY3Rpb24gKCkge1xuICAgICAgICAgICAgJG5hdmlnYXRpb24ucmVtb3ZlQ2xhc3MoJ2lzLW9wZW4nKTtcbiAgICAgICAgICB9LCAyMDApO1xuICAgICAgICB9XG4gICAgICAgIGlmIChldmVudC5rZXlDb2RlID09PSA5ICYmICRuYXZpZ2F0aW9uTGFzdExpbmsuaXMoJzpmb2N1cycpICYmICFldmVudC5zaGlmdEtleSAmJiAkbmF2aWdhdGlvbi5oYXNDbGFzcygnaXMtb3BlbicpKSB7XG4gICAgICAgICAgZXZlbnQucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgICAkbWVudUNsb3NlLmZvY3VzKCk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICAgIGlmICgkc2VhcmNoVG9nZ2xlLmF0dHIoJ2FyaWEtZXhwYW5kZWQnKSA9PSAndHJ1ZScpIHtcbiAgICAgICAgaWYgKGV2ZW50LmtleUNvZGUgPT09IDI3KSB7XG4gICAgICAgICAgJHNlYXJjaE5hdi5hdHRyKCdhcmlhLWhpZGRlbicsICd0cnVlJykucmVtb3ZlQ2xhc3MoJ2lzLW9wZW4nKTtcbiAgICAgICAgICAkc2VhcmNoVG9nZ2xlLmF0dHIoJ2FyaWEtZXhwYW5kZWQnLCAnZmFsc2UnKTtcbiAgICAgICAgICAkc2VhcmNoVG9nZ2xlLmZvY3VzKCk7XG4gICAgICAgICAgaWYgKHZlcmdlLnZpZXdwb3J0VygpID49IGJyZWFrcG9pbnRzLmxhcmdlKSB7XG4gICAgICAgICAgICAkbmF2aWdhdGlvbi5hdHRyKCdhcmlhLWhpZGRlbicsICdmYWxzZScpO1xuICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAkbmF2aWdhdGlvbi5hdHRyKCdhcmlhLWhpZGRlbicsICd0cnVlJyk7XG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIC8vTWFrZSBzdXJlIHdlIGtlZXAgZm9jdXMgaWYgdXNlciBjbGlja3Mgb24gYmFja2dyb3VuZFxuICAgICAgaWYgKCQoZG9jdW1lbnQuYWN0aXZlRWxlbWVudCkuaGFzQ2xhc3MoJ3NlYXJjaC1pcy1vcGVuJykpIHtcbiAgICAgICAgaWYgKGV2ZW50LmtleUNvZGUgPT09IDkgJiYgZXZlbnQuc2hpZnRLZXkpIHtcbiAgICAgICAgICAkc2VhcmNoSW5wdXQuZm9jdXMoKTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH0pO1xuICAgICRzZWFyY2hCdG4ub24oJ2tleWRvd24nLCBmdW5jdGlvbiAoZXZlbnQpIHtcbiAgICAgIGlmIChldmVudC5rZXlDb2RlICE9PSA5IHx8IGV2ZW50LnNoaWZ0S2V5IHx8ICEkc2VhcmNoVG9nZ2xlLmxlbmd0aCkgcmV0dXJuO1xuICAgICAgZXZlbnQucHJldmVudERlZmF1bHQoKTtcbiAgICAgICRzZWFyY2hDbG9zZS5mb2N1cygpO1xuICAgIH0pO1xuICAgICRzZWFyY2hDbG9zZS5vbigna2V5ZG93bicsIGZ1bmN0aW9uIChldmVudCkge1xuICAgICAgaWYgKGV2ZW50LmtleUNvZGUgIT09IDkgfHwgISRzZWFyY2hUb2dnbGUubGVuZ3RoKSByZXR1cm47XG4gICAgICBldmVudC5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgaWYgKCFldmVudC5zaGlmdEtleSkge1xuICAgICAgICAkc2VhcmNoSW5wdXQuZm9jdXMoKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgICRzZWFyY2hCdG4uZm9jdXMoKTtcbiAgICAgIH1cbiAgICB9KTtcbiAgICAkc2VhcmNoVG9nZ2xlLm9uKCdjbGljaycsIGZ1bmN0aW9uIChldmVudCkge1xuICAgICAgZXZlbnQucHJldmVudERlZmF1bHQoKTtcbiAgICAgIHNldFRpbWVvdXQoZnVuY3Rpb24gKCkge1xuICAgICAgICAkc2VhcmNoQ2xvc2UuZm9jdXMoKTtcbiAgICAgIH0sIDUpO1xuICAgICAgc2V0VGltZW91dChmdW5jdGlvbiAoKSB7XG4gICAgICAgICRzZWFyY2hOYXYuYWRkQ2xhc3MoJ2lzLW9wZW4nKTtcbiAgICAgIH0sIDIwMCk7XG4gICAgfSk7XG4gICAgJHNlYXJjaENsb3NlLm9uKCdjbGljaycsIGZ1bmN0aW9uIChldmVudCkge1xuICAgICAgJHNlYXJjaE5hdi5yZW1vdmVDbGFzcygnaXMtb3BlbicpO1xuICAgICAgJHNlYXJjaFRvZ2dsZS5mb2N1cygpO1xuICAgIH0pO1xuXG4gICAgLy9JRSBTa2lwIExpbmsgRml4XG4gICAgJCgnLmlzLWllIC5za2lwLWxpbmtzIC5saXN0X19saW5rJykuY2xpY2soZnVuY3Rpb24gKGUpIHtcbiAgICAgICQoJyNjb250ZW50JykuYXR0cigndGFiaW5kZXgnLCAnLTEnKTtcbiAgICB9KTtcblxuICAgIC8vQWNjb3VudCBGb3JtcyBMb2FkIE1vcmUgRm9jdXNcbiAgICB2YXIgJG1vcmVTdWJtaXR0ZWRCdXR0b24gPSAkKCcjbW9yZS1zdWJtaXR0ZWQnKTtcbiAgICBmdW5jdGlvbiBmb2N1c09uTmV3QWNjb3VudEl0ZW0oKSB7XG4gICAgICB2YXIgJHByZXZpb3VzSXRlbXNUb3RhbCA9ICQoJyNzdWJtaXR0ZWQtbGlzdCcpLmF0dHIoJ2RhdGEtZGlzcGxheWVkJyk7XG4gICAgICBzZXRUaW1lb3V0KGZ1bmN0aW9uICgpIHtcbiAgICAgICAgdmFyICRmaXJzdE5ld0l0ZW0gPSAkKCcjc3VibWl0dGVkLWxpc3QgbGk6bnRoLWNoaWxkKCcgKyAocGFyc2VJbnQoJHByZXZpb3VzSXRlbXNUb3RhbCkgKyAxKSArICcpJyk7XG4gICAgICAgICRmaXJzdE5ld0l0ZW0uZmluZCgnYScpLmZvY3VzKCk7XG4gICAgICB9LCA4MDApO1xuICAgIH1cbiAgICAkbW9yZVN1Ym1pdHRlZEJ1dHRvbi5vbigna2V5ZG93bicsIGZ1bmN0aW9uIChldmVudCkge1xuICAgICAgaWYgKGV2ZW50LmtleUNvZGUgPT09IDMyIHx8IGV2ZW50LmtleUNvZGUgPT09IDEzKSB7XG4gICAgICAgIGZvY3VzT25OZXdBY2NvdW50SXRlbSgpO1xuICAgICAgfVxuICAgIH0pO1xuICAgICRtb3JlU3VibWl0dGVkQnV0dG9uLmNsaWNrKGZ1bmN0aW9uICgpIHtcbiAgICAgIGZvY3VzT25OZXdBY2NvdW50SXRlbSgpO1xuICAgIH0pO1xuICAgIC8vIEZpeCBJRSBEb3VibGUgZm9jdXMgb24gaW1hZ2UgdXBsb2FkXG4gICAgdmFyICRldmVudFN1Ym1pdEltYWdlID0gJCgnLmlzLWllLmV2ZW50LXN1Ym1pdC1mb3JtICNpbWFnZScpO1xuICAgICRldmVudFN1Ym1pdEltYWdlLm9uKCdrZXlkb3duJywgZnVuY3Rpb24gKGUpIHtcbiAgICAgIGlmIChlLmtleUNvZGUgPT0gOSkge1xuICAgICAgICBpZiAoZS5zaGlmdEtleSkge1xuICAgICAgICAgIC8vIEZvY3VzIG9uIERlc2NyaXB0aW9uXG4gICAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICAgICQoJyNkZXNjcmlwdGlvbicpLmZvY3VzKCk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgLy8gRm9jdXMgb24gU3VibWl0XG4gICAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICAgICQoJy5mb3JtX19mb290ZXIgYnV0dG9uW3R5cGU9XCJzdWJtaXRcIl0nKS5mb2N1cygpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgICBpZiAoZS5rZXlDb2RlID09IDEzKSB7XG4gICAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgJGV2ZW50U3VibWl0SW1hZ2UuY2xpY2soKTtcbiAgICAgIH1cbiAgICB9KTtcbiAgfSk7XG5cbiAgLy9NYWtlIHN1cmUgYWR2ZXJ0IHdpZGdldCBib3hlcyBhcmUgdGhlIHNhbWUgc2l6ZVxuICBmdW5jdGlvbiByZXNpemVBZHZlcnRXaWRnZXQoKSB7XG4gICAgJCgnLndpZGdldC1jdXN0b21lci1hZHZlcnQnKS5lYWNoKGZ1bmN0aW9uICgpIHtcbiAgICAgIHZhciAkY3VycmVudEFkdmVydFdpZGdldCA9ICQodGhpcyk7XG4gICAgICB2YXIgJGN1cnJlbnRBZHZlcnRXaWRnZXRDb250ZW50ID0gJGN1cnJlbnRBZHZlcnRXaWRnZXQuZmluZCgnLmNhdGFsb2d1ZS1hZHZlcnRfX2NvbnRlbnQnKTtcbiAgICAgIGlmICgkKHdpbmRvdykud2lkdGgoKSA+IGJyZWFrcG9pbnRzLm1vYmlsZSkge1xuICAgICAgICAkY3VycmVudEFkdmVydFdpZGdldENvbnRlbnQuaGVpZ2h0KCdhdXRvJyk7XG4gICAgICAgICRjdXJyZW50QWR2ZXJ0V2lkZ2V0Q29udGVudC5jc3MoJ21pbi1oZWlnaHQnLCAnYXV0bycpO1xuICAgICAgICB2YXIgbWF4SGVpZ2h0ID0gMDtcbiAgICAgICAgJGN1cnJlbnRBZHZlcnRXaWRnZXRDb250ZW50LmVhY2goZnVuY3Rpb24gKCkge1xuICAgICAgICAgIGlmICgkKHRoaXMpLmhlaWdodCgpID4gbWF4SGVpZ2h0KSB7XG4gICAgICAgICAgICBtYXhIZWlnaHQgPSAkKHRoaXMpLm91dGVySGVpZ2h0KCk7XG4gICAgICAgICAgfVxuICAgICAgICB9KTtcbiAgICAgICAgJGN1cnJlbnRBZHZlcnRXaWRnZXRDb250ZW50LmhlaWdodChtYXhIZWlnaHQgKyAncHgnKTtcbiAgICAgICAgJGN1cnJlbnRBZHZlcnRXaWRnZXRDb250ZW50LmNzcygnbWluLWhlaWdodCcsICRjdXJyZW50QWR2ZXJ0V2lkZ2V0Q29udGVudC5vdXRlckhlaWdodCgpKTtcbiAgICAgICAgJGN1cnJlbnRBZHZlcnRXaWRnZXRDb250ZW50LmhlaWdodCgnYXV0bycpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgJGN1cnJlbnRBZHZlcnRXaWRnZXRDb250ZW50LmhlaWdodCgnYXV0bycpO1xuICAgICAgICAkY3VycmVudEFkdmVydFdpZGdldENvbnRlbnQuY3NzKCdtaW4taGVpZ2h0JywgJ2F1dG8nKTtcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIC8vIE9uIHdpbmRvdyBsb2FkLi4uXG4gIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdsb2FkJywgZnVuY3Rpb24gKCkge1xuICAgIGNhcm91c2VsSW5pdCgnLmpzLWNhcm91c2VsJyk7XG4gICAgc2tpcE1hcHMoKTtcbiAgICAvL3dpZGdldFNlcnZpY2VzUmVzaXplKCk7XG4gICAgcmVzaXplQWR2ZXJ0V2lkZ2V0KCk7XG4gICAgZGF0ZUlucHV0UG9seWZpbGxTaXRlaW1wcm92ZUZpeGVzKCk7XG4gIH0pO1xuXG4gIC8vIE9uIHdpbmRvdyByZXNpemUuLi5cbiAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3Jlc2l6ZScsIGZ1bmN0aW9uICgpIHtcbiAgICBpZiAodmVyZ2Uudmlld3BvcnRXKCkgPT0gdmlld3BvcnRzLndpZHRoKSByZXR1cm47XG4gICAgdmlld3BvcnRzLmhlaWdodCA9IHZlcmdlLnZpZXdwb3J0SCgpO1xuICAgIHZpZXdwb3J0cy53aWR0aCA9IHZlcmdlLnZpZXdwb3J0VygpO1xuICAgIHJlc2l6ZUFkdmVydFdpZGdldCgpO1xuICAgIHNldFNpdGVNaW5IZWlnaHQoKTtcbiAgICB0b2dnbGVNb2JpbGVTd2FwKG1lbnUubmF2aWdhdGlvbiwgbWVudS50b2dnbGUsIGJyZWFrcG9pbnRzLmxhcmdlLCB0cnVlKTtcbiAgICBpZiAodmlld3BvcnRzLndpZHRoID49IGJyZWFrcG9pbnRzLmxhcmdlKSB7XG4gICAgICBib2R5LmNsYXNzTGlzdC5yZW1vdmUoJ21lbnUtb3BlbicpO1xuICAgICAgJG5hdmlnYXRpb24ucmVtb3ZlQ2xhc3MoJ2lzLW9wZW4nKTtcbiAgICB9XG4gIH0pO1xuXG4gIC8qKlxuICAgKiBPbiBvcmllbnRhdGlvbiBjaGFuZ2VcbiAgICovXG4gIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdvcmllbnRhdGlvbmNoYW5nZScsIGZ1bmN0aW9uICgpIHtcbiAgICByZXNpemVBZHZlcnRXaWRnZXQoKTtcbiAgfSk7XG59KShqUXVlcnkpOyJdfQ==

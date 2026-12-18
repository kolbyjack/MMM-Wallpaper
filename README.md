# Module: MMM-Wallpaper
The module allows you to add wallpapers from various online sources.  Useful for MagicMirror installations that aren't actually mirrors.

## Installation

In your terminal, go to your MagicMirror's Module folder:
````sh
cd ~/MagicMirror/modules
````

Clone this repository:
````sh
git clone https://github.com/kolbyjack/MMM-Wallpaper.git
````

Install the module dependencies:
````sh
cd MMM-Wallpaper
npm install
````

Configure the module in your `config.js` file.

**Note:** After starting the Mirror, it will take a few seconds before the wallpapers start to appear.

## Using the module

To use this module, add it to the modules array in the `config/config.js` file:
````javascript
modules: [
  {
    module: "MMM-Wallpaper",
    position: "fullscreen_below",
    config: { // See "Configuration options" for more information.
      source: "bing",
      slideInterval: 60 * 1000 // Change slides every minute
    }
  }
]
````

## Configuration options

The following properties can be configured:

|Option|Default|Description|
|---|---|---|
|`source`|`"bing"`|The image source to use. See table below for supported sources. It can also be an array of sources, one of which is chosen at random for each update, or an object containing `source` and source-specific options.|
|`caption`|`true`|Whether to display the image caption/attribution when available.|
|`captionPosition`|`{ bottom: "25px", right: "25px" }`|CSS offsets for the caption/attribution. Set `top`, `right`, `bottom`, and/or `left`; the default places it in the bottom-right corner.|
|`fadeEdges`|`false`|Whether to fade the top and bottom 10% of the image.|
|`updateInterval`|`60 * 60 * 1000`|How often (in ms) to check the source for new wallpapers.|
|`slideInterval`|`5 * 60 * 1000`|How often (in ms) to change images.|
|`maximumEntries`|`10`|The maximum number of images to load from the source.|
|`filter`|`"grayscale(0.5) brightness(0.5)"`|The CSS filter to apply to the images, to improve readability of other modules' text|
|`orientation`|`"auto"`|The image orientation to retrieve. Choices are "vertical," "horizontal," and "auto." Used by the `pexels`, `bing`, and `unsplash` sources (`vertical` and `horizontal` map to Unsplash's `portrait` and `landscape`).|
|`crossfade`|`true`|Whether to crossfade between images when loading a new wallpaper, or just replace the current image.|
|`kenBurnsEffect`|`false`|Whether to slowly zoom in or out from a random corner while each wallpaper is displayed. The animation duration follows `slideInterval`, or 30 seconds when automatic slideshow timing is disabled.|
|`maxWidth`|`MAX_SAFE_INTEGER`|Maximum width of selected variant (only supported for reddit & flickr sources).|
|`maxHeight`|`MAX_SAFE_INTEGER`|Maximum height of selected variant (only supported for reddit & flickr sources).|
|`nsfw`|`true`|Whether to allow 18+ images to be chosen (only supported for reddit sources).|
|`shuffle`|`true`|Whether to randomly select images from those sources that support it, or cycle through the latest.|
|`size`|`cover`|Sizing policy for images.  Similar to CSS [background-size](https://www.w3schools.com/cssref/css3_pr_background-size.asp).  Choices are "cover," "contain," and "auto."|
|`userPresenceAction`|`"none"`|What action to take when a `USER_PRESENCE` notification is received.  Choices are "none," "show," and "hide."|
|`fillRegion`|`true`|Whether to fill the region where the module is positioned, or to add a div in the normal flow of the page.  When set to `false`, the `width` and `height` properties may be set to restrict the size of the module.|
|`width`|`"auto"`|Width of the content when `fillRegion` is `false`.|
|`height`|`"auto"`|Height of the content when `fillRegion` is `false`.|

### Grouping source configuration

Use an object for `source` to keep a source and its source-specific options together. The object's properties are merged into the module configuration and override matching top-level properties.

```javascript
config: {
  source: {
    source: "flickr-api:publicPhotos",
    flickrApiKey: "your-api-key",
    flickrResultsPerPage: 100
  }
}
```

You can also set `source` to an array. The module chooses one at random each time it requests updated wallpapers:

```javascript
config: {
  source: [
    "bing",
    "firetv",
    "chromecast",
    {
      source: "local:D:\\pictures"
    },
    {
      source: "flickr-api:publicPhotos",
      flickrApiKey: "your-api-key",
      flickrResultsPerPage: 100
    }
  ]
}
```

An object can group options with an array as well:

```javascript
config: {
  source: {
    source: ["bing", "firetv"],
    maximumEntries: 12
  }
}
```

|Source|Description|
|---|---|
|`"apod"`|Cycles through the most recent daily wallpapers from NASA's Astronomy Picture of the Day (standard resolution).|
|`"apodhd"`|Cycles through the most recent daily wallpapers from NASA's Astronomy Picture of the Day (high resolution).|
|`"bing"`|Cycles through the most recent daily wallpapers from Bing.|
|`"chromecast"`|Cycles through random selections of the Chromecast wallpapers (thanks TheLukaBoss).|
|`"firetv"`|Cycles through random selections of the FireTV wallpapers.|
|`"flickr-api:<source>"`|Cycles through random selections of the specified flickr photos.  See below for details.|
|`"http(s)://url"`|Reloads the specified url at the configured interval.|
|`"icloud:<album id>"`|Cycles through random selections of the specified album.|
|`"json+http(s)://url"`|For any endpoint that returns a JSON list of images as `[{"url":"...","caption":"..."}]`|
|`"lightroom:<user.myportfolio.com/album>"`|Cycles through random selections of the specified album.|
|`"local:</path/to/directory>"`|Cycles through random selections of the images in the specified local directory.|
|`"synology-moments:<url>"`|Cycles through the latest images from the specified Synology moments album.|
|`"/r/<subreddit>"`|Cycles through the most recent `hot` image posts from the subreddit.|
|`"/user/<username>/m/<subreddit>"`|Cycles through the most recent `hot` image posts from the specified multireddit.|
|`"metmuseum:<departmentID>,<isHighlight>,<q>"`|Cycle through collections in the Metropolitan Museum of Art. [departmentID](https://collectionapi.metmuseum.org/public/collection/v1/departments) is a number specifying collection type, e.g., Asian art, paintings etc. `<isHighlight>` is a `boolean` to show only highlighted artwork if set to `true`. `<q>` is keyword, e.g. artist name, culture, etc. All fields can be set to the wildcard `*`. For example, `"metmuseum:11,true,*"` would display highlighted European paintings.|
|`"nasa:<search term>"`|Cycles through images specified in `search term` of NASA's Image and Video Library (https://api.nasa.gov/).|
|`"unsplash"`|Cycles through random photos from Unsplash, optionally filtered by `unsplashQuery`, `unsplashCollectionIDs`, or `unsplashUserName`. Requires an Unsplash API key.|

Source-specific configuration items:

unsplash:

|Option|Default|Description|
|---|---|---|
|`unsplashAPIKey`|`""`|Unsplash API access key. Required when `source` is `"unsplash"`.|
|`unsplashQuery`|`""`|Search term used to select a random photo.|
|`unsplashCollectionIDs`|`false`|Collection IDs used to restrict random photos; accepts an array or a comma-separated string.|
|`unsplashUserName`|`false`|Restrict random photos to this Unsplash username. Takes precedence over `unsplashCollectionIDs`.|
|`unsplashPhotoID`|`false`|Load this specific Unsplash photo instead of a random photo; overrides `unsplashQuery` and other filters.|

Unsplash attribution is not required, but it is encouraged by Unsplash. If `caption` is enabled, the photographer credit is shown as the image caption and can be repositioned with `captionPosition`. Consider leaving it on.

A demo-tier key allows 50 API requests per rolling hour; each random request can return up to 30 photos, so this source caps `maximumEntries` at 30. The helper pauses requests when 5 or fewer remain and limits its own requests to 45 per rolling hour. `slideInterval` keeps cycling loaded photos while requests are paused.

flickr-api:

|Option|Default|Description|
|---|---|---|
|`"flickrApiKey"`|`none`|Sign up for an [api key](https://www.flickr.com/services/apps/create/noncommercial/) and enter it here. (Required)|
|`"flickrDataCacheTime"`| `24*60*60*3600` (1 day) | How long to cache image metadata retrieved from Flickr. |
|`"flickrResultsPerPage"`| `500` | How many photo results per page to request from the Flickr API. |

*Notes:*
* You can specify multiple Flickr sources separated by `;`. For example: `flickr-api:publicPhotos;photos/<user1>/favorites;photos/<user2>/favorites`
  * If `shuffle` is `true`, up to `maximumEntries` will be listed from each source, then shuffled and no more than `maximumEntries` presented.
  * If `shuffle` is `false`, up to `maximumEntries` photos will be presented from the sources in order.
* Flickr limits usage by a single API key to 3600 queries per hour. If you set a very high `maximumEntries` you may run into this limit. This module makes the following Flickr API calls every `updateInterval`:
  * At least 1 call to `getPublicPhotos` per configured source (each call returns up to 500 photos; if there are more, and you've set `maximumEntries` higher, there will be further calls)
  * 1 call to `getSizes` per photo selected for display (at most `maximumEntries`); the results are cached for `flickrDataCacheTime`.
* Very large images can consume excessive memory on the client. To prevent this, tune `maxWidth` and `maxHeight` to suit your display setup.
  * It is important to not set the limits too low! Photos with unusual aspect ratios can lead to a poor experience. We suggest about 1.5x your display resolution as a good starting point.

|Source|Description|
|---|---|
|`publicPhotos`|Loads unfiltered public content.|
|`tags/<tags>/<tagmode>`|Load public content matching the specified comma-separated tags.  `tagmode` can be `all` or `any` (default `all`).|
|`photos/<username>`|Load public images from the user's photostream.|
|`photos/<username>/galleries/<gallery id>`|Load public images from the user's specified gallery.|
|`photos/<username>/favorites`|Load public images from the user's favorites.|
|`photos/<username>/albums/<album id>`|Load public images from the user's specified album.
|`groups/<groupname>`|Load public images from the group's pool.|

http:// or https:// url:

|Option|Default|Description|
|---|---|---|
|`"addCacheBuster"`|`true`|Whether to add a cache-busting argument to the query string (`mmm-wallpaper-ts`).|

local:

|Option|Default|Description|
|---|---|---|
|`"recurseLocalDirectories"`|`false`|Whether to recurse into subdirectories when looking for images.|

You can specify multiple local directories by separating their paths with semicolons, for example `local:/path/to/photos;/path/to/favorites`. Images are loaded from each directory. Set `recurseLocalDirectories` to `true` to include images in their subdirectories.

## Notifications

MMM-Wallpaper can react to the following notifications sent by other modules:

|Notification|Payload|Description|
|---|---|---|
|`LOAD_NEXT_WALLPAPER`|`none`|Will load the next wallpaper from the configured source.|
|`LOAD_PREVIOUS_WALLPAPER`|`none`|Will load the previous wallpaper from the configured source.|
|`UPDATE_WALLPAPER_CONFIG`|`string` or `object`|If the payload is a string, the module will use it as the new source to begin loading wallpapers.  If the payload is an object, the module will update its configuration with the object's properties.  In either case, a new wallpaper will immediately be loaded and the update timer will be reset.|
|`UNSPLASH_QUERY`|`string`|When `source` is `"unsplash"`, replace `unsplashQuery` and immediately fetch a new photo. An empty string clears the query.|
|`USER_PRESENCE`|`bool`|Will take the appropriate action to hide or show itself based on the value of the payload and the configured `userPresenceAction`.|


<!-- Generated file. Do not edit by hand. Run npm run gen:sdk. -->

# Type Alias: PluginTransportCards

> **PluginTransportCards** = `object`

The HTML cards a transport can send (API 41), with the limits of its platform.
Timon keeps a card over one of them and tells the person its title instead.
What the transport adds to a page comes out of these numbers: declare less.

## Properties

### maxCompressedBytes?

> `optional` **maxCompressedBytes?**: `number`

Bytes of the HTML once compressed with zlib at level 9, when the platform bounds that too.

***

### maxHtmlBytes

> **maxHtmlBytes**: `number`

UTF-8 bytes of the HTML.

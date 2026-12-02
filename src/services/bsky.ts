import { error } from "console";
import urlMetadata from 'url-metadata';
import { AtpAgent, RichText, ComAtprotoRepoUploadBlob } from "@atproto/api";

import * as T from "../../types/index";

export class BlueSky {

  private static instance:BlueSky;

  public blueskyPassword:string;

  // Service Instance Initialization
  static getInstance() {

      if (!BlueSky.instance) {
          BlueSky.instance = new BlueSky();
      }
      return BlueSky.instance;

  }

  constructor() {

      if(!process.env.EUROBOT_BLUESKY_KEY) throw error;

      this.blueskyPassword = process.env.EUROBOT_BLUESKY_KEY;

  }

  //
  // Upload Image to Bluesky. Return image upload info from Bluesky. 
  //
  public async upImageToBSky(url:string, agent:AtpAgent) {

    try {

      // Get the fileblob
      let blob = await fetch(url).then(r => r.blob())
      .catch(e=>console.log(e));
      if(blob) {
          
          // Turn it into an arrayBuffer
          const buffer = await blob.arrayBuffer()
              .catch(e=>{console.log(e)});
          if(buffer) {

              // make it an int8 Array
              const int8Arr = new Uint8Array(buffer);
              if(int8Arr) {

                // Upload it to Bluesky
                return await agent.uploadBlob(int8Arr);

              }

              return;

          }

          return;

      }

      return;

    } catch(e) {

      throw e;

    }

  }

  //
  // Send text to Bluesky
  //
  public async send(text:string,attachments:string[]) {

    try {

      let embedObj:T.BlueskyEmbedObj;

      // Login
      const agent = new AtpAgent({ service: "https://bsky.social" });
      if(!agent) return;

      await agent.login({
        identifier: "forumgotterfunken@gmail.com",
        password: this.blueskyPassword,
      });

      // Is there a link?
      const matches = text.match(/https?:\/\/\S+/gi);
      if (!matches || matches.length < 1) return;

      const cleanText = text.replace(matches[0],"");
      const cleanURL = matches[0];

      const imageData:T.BlueskyEmbedImage[] = [];

      if(attachments.length > 0) {

        for (const attachment of attachments) {

          if(attachment.includes(".png") || attachment.includes(".jpg") || attachment.includes(".jpeg")) {
            
            const imageDataResult = await this.upImageToBSky(attachment,agent)
              .catch(e=>console.log(e));

            if(!imageDataResult || !imageDataResult.success) continue;

            imageData.push(
              {
                alt:cleanText ? cleanText : "",
                image:imageDataResult.data.blob
              }
            );

          }

        }

        // Fill embedObj
        embedObj = {
          embed: {
              $type: 'app.bsky.embed.images',
              images:imageData
            }
        };

      } else {
        
        //
        // LINK
        //

        // Get URL's metadata
        const metaData = await urlMetadata(matches[0])
          .catch(e=>console.log(e));

        embedObj = {
          embed: {
            $type: "app.bsky.embed.external",
            external:{
              uri:cleanURL,
              title:cleanText,
              description:""
            }
          }
        };

        if(metaData && embedObj.embed.external) {

          if(metaData['og:url']) embedObj.embed.external.uri = metaData['og:url'];
          if(metaData['og:title']) embedObj.embed.external.title = metaData['og:title'];
          if(metaData['og:description']) embedObj.embed.external.description = metaData['og:description'];

          if(metaData['og:image']) {

            const thumb = await this.upImageToBSky(metaData['og:image'],agent)
            if(thumb && thumb.success) {
              if (embedObj.embed.external) embedObj.embed.external.thumb = thumb.data.blob;
            }

          }

        }

      }

      // Enrich text
      const richText = new RichText({ text:text });
      await richText.detectFacets(agent);

      // Prepare payload
      let payload = {
          $type: "app.bsky.feed.post" as const,
          text: richText.text,
          facets: richText.facets,
          createdAt: new Date().toISOString(),
      };

      // Merge embedObj
      if(embedObj) payload = {...payload, ...embedObj};

      // Post
      return await agent.post(payload);

    } catch(e) {

      throw e;

    }

  }

}

export default BlueSky.getInstance();
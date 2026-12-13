import {Message, EmbedBuilder, TextChannel} from "discord.js";
import discord from "../services/discord.js";
import db from "../services/db.js";

// push embed job outputs to discord
export const postEmbedToDiscord = async (channelType:string,embed:EmbedBuilder) => {

    const confChannels = discord.ChannelConfig.filter(ch=>ch.type === channelType);
    if(confChannels.length < 1) return;

    for(const guild of discord.Client.guilds.cache.values()) {

        for(const targetChannel of confChannels) {

            const channel = guild.channels.cache.get(targetChannel.channel) as TextChannel;
            if(channel) {
                await channel.send({embeds:[embed]}).catch(e=>{console.log(e)});
            }
            return;

        }

        return;

    };

    return;

}

export const messageContentHTTPSReplace = (message:Message):string|undefined => {

    let cleaned:string|undefined;

    if(message.content.startsWith("!")) {
        return;
    }

    // Twitter/X Replace
    if(message.content.match(/https:\/\/(www\.)?((twitter)|(x))(\.com)\/\w*\/status\/[0-9]*/gm)) {

        cleaned = message.content.replace(/(twitter|x)(\.com)/gm,"fxtwitter.com");
    
    }

    // Instagram Replace
    if(message.content.includes('https://instagram.com') || message.content.includes('https://www.instagram.com')) {
        
        cleaned = message.content.replace(/(instagram\.com)/gm,"kkinstagram.com");

    }

    // Threads Replace
    if(message.content.includes('https://threads.com') || message.content.includes('https://www.threads.com')) {
            
        cleaned = message.content.replace(/(threads\.com)/gm,"fzthreads.com");

    }

    // Spotify Replace
    if(message.content.includes('https://open.spotify.com/')) {

        cleaned = message.content.replace(/(open\.spotify)/gm,"player.spotify");

    }

    // Reddit Replace
    if(message.content.includes('https://reddit.com') || message.content.includes('https://www.reddit.com')) {
        
        const match = message.content.match(/\/(?:s|comments)\/([a-z0-9]+)/i);

        if (match && match.length > 0) {
    
            cleaned = message.content.replace(/(reddit\.com)/gm,"vxreddit.com");

        }
    }

    return cleaned;

}

export const duplicateDiscordLinkCheck = async (link:string):Promise<boolean> => {

    try {
        const result = await db.query("SELECT * FROM discord_log_links WHERE link = ?", [link]);
        if(result.rowCount > 0) {
            return true;
        }
        return false;
    
    } catch (error) {
    
        console.error("Error checking for duplicate Discord link:", error);
        return false;
    
    }

}

export const duplicateDiscordLinkCheckInsert = async (message_id:string, link:string):Promise<boolean> => {

    try {
        await db.query("INSERT INTO discord_log_links (message_id, url) VALUES (?, ?)", [message_id, link]);
        return true;
    } catch (error) {
        console.error("Error inserting Discord link:", error);
        return false;
    }

}


//     // push embed title/url combos to discord
//     public async pushTextToDiscord(name:string,text:string) {

//         const confChannels = discord.Config.Channels.filter(ch=>ch.category === name);
//         if(confChannels.length < 1) return;
        
//         discord.Client.guilds.cache.forEach(guild => {

//             Tools.asyncForEach(confChannels,async (target:Eurobot.Channel) => {

//                 const channel = guild.channels.cache.get(target.channel_id) as TextChannel;
//                 if(channel) {
//                     await channel.send({content:text}).catch(e=>{console.log(e)});
//                 }
//                 return;

//             });

//             return;

//         });

//         return;


//     }

// }
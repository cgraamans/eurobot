import * as T from "../../types/index.d.js";

import {Message,EmbedBuilder, TextChannel, MessageType, ChannelType} from "discord.js";

import discord from "../services/discord.js";
import db from "../services/db.js";

import { messageContentHTTPSReplace, duplicateDiscordLinkCheck, duplicateDiscordLinkCheckInsert } from "../models/discord.js";
import { getTreaties } from "../models/https.js";
import BlueSky from "../services/bsky.js";

module.exports = {

	name: 'messageCreate',

	//
	// Main Execution Function
	//
	async execute(message:Message) {

		// ignore if no author
		if (!message.author) return;

		//
		// CHANNELS IN GUILDS ONLY
		//
		if(message.channel && message.guild) {

			if(!message.member) return;

			// Channel processing
			//
			// Check channel list and act on message in channel if in list.
			const isActionChan: T.ChannelConfig | undefined = discord.ChannelConfig.find((o:T.ChannelConfig)=>o.channel === message.channel.id);
			if(isActionChan) {

				if(isActionChan.type === "ignore") return;
				if(isActionChan.type === "broadcast") {

					if (message.content.includes("https://")) {

						const attachmentList:string[] = []; 

						if(message.attachments) {

							for(const file of message.attachments.values()) {

								attachmentList.push(file.url);
							
							}

						}

						BlueSky.send(message.content,attachmentList)

					}

					return;

				}

			}

			// Introduction Channel
			//
			// Automatically register and welcome to general if they speak in the introduce-yourself channel.
			if(message.guild.id === "257838262943481857" && !message.member.roles.cache.get("581605959990771725") && message.channel.id === "1063966888201293974") {

				message.member.roles.add("581605959990771725");
				const general = message.guild.channels.cache.get("257838262943481857") as TextChannel;

				if(general) {

					await general.send(`Welcome to Forum Gotterfunken, <@${message.member.id}>!`);

				}

				return;

			}

			// 
			// Message Content HTTPS Replace
			//
			if (message.member.roles.cache.some(role => ['Registered'].includes(role.name)) && !message.member.user.bot) {
				const cleaned = messageContentHTTPSReplace(message);
				let duplicateCheck = false;
				if(cleaned) {

					// If message contains links, send them to the link-archive channel
					const links = (cleaned.match(/https?:\/\/[^\s<>"']+/gi) || [])
						.map(url => url.replace(/[.,!;:)]+$/, ""));

					if(links.length > 0) {

						for(const link of links) {

							const isDuplicate = await duplicateDiscordLinkCheck(link);
							if(!isDuplicate) {

								await duplicateDiscordLinkCheckInsert(message.id, link);
								await (message.guild.channels.cache.find((c) => c.id === "1580264165711544443") as TextChannel).send({
									content:`By ${message.author.displayName} in ${message.channel.toString()}\n${link}`,
									flags:[4096]
								});

							} else {

								duplicateCheck = true;

							}

						}

					}

					const payload = {
						content:`By ${message.author.displayName} in ${message.channel.toString()}\n${cleaned}`,
						flags:[4096]
					};
					
					if(message.type === MessageType.Reply) {

						const parentMsg = await message.fetchReference();
						const sentMessage = await parentMsg.reply(payload);

						if(duplicateCheck) {
							sentMessage.react("♻️");
						}

					} else {

						if(message.mentions.channels.size > 0) {

							message.mentions.channels.each(async channelMentioned=>{

								await channelMentioned.fetch();
								if(channelMentioned.type === ChannelType.GuildText) await channelMentioned.send(payload);

							});

						}

						const sentMessage = await (message.channel as TextChannel).send(payload);
						if(duplicateCheck) {
							sentMessage.react("♻️");
						}

					}

					await message.delete();
		
					return;
			
				} else {

					let baseMsg = message;
					if(message.type === MessageType.Reply) baseMsg = await message.fetchReference();
					if(baseMsg.content.includes("https://")) {

						// If message contains links, send them to the link-archive channel
						const links = (message.content.match(/https?:\/\/[^\s<>"']+/gi) || [])
							.map(url => url.replace(/[.,!;:)]+$/, ""));

						if(links.length > 0) {

							for(const link of links) {

								const isDuplicate = await duplicateDiscordLinkCheck(link);
								if(!isDuplicate) {

									await duplicateDiscordLinkCheckInsert(message.id, link);
									await (message.guild.channels.cache.find((c) => c.id === "1580264165711544443") as TextChannel).send({
										content:`By ${baseMsg.author.displayName} in ${message.channel.toString()}\n${link}`,
										flags:[4096]
									});

								} else {

									duplicateCheck = true;

								}

							}

						}

						if( message.mentions.channels.size > 0) {

							let payload = `By ${baseMsg.author.displayName} in ${message.channel.toString()}\n${baseMsg.content}`;

							if(discord.Client.user && baseMsg.author.id === discord.Client.user.id) {
								payload = baseMsg.content;
							}

							message.mentions.channels.each(async channelMentioned=>{

								await channelMentioned.fetch();
								if(channelMentioned.type === ChannelType.GuildText) await channelMentioned.send(payload);

							});

							return;

						}

						if(duplicateCheck) {
							message.react("♻️");
						}

					}

				}

			}

			//
			// TEU, TFEU LOOKUP
			// 
			const treaty = message.content.toLowerCase().match(/((\d+|\d+\.\d+) (tfeu|teu))/gm);
			if(treaty) {

				const treatyObj = await getTreaties(treaty);

				if(treatyObj && treatyObj.article && treatyObj.articleLink && treatyObj.articleLink) {

					let embed = new EmbedBuilder()
						.setTitle(treatyObj.title)
						.setColor(0xFFCC00)
						.setDescription(`**${treatyObj.article}**\n\n${treatyObj.articleText}\n\n${treatyObj.articleLink}`);

					await message.reply({embeds:[embed]});

				}

			}

			//
			// Brain
			//
			const clientUser = discord.Client.user;
			if(clientUser && (message.mentions.has(clientUser) || message.content.toLowerCase().includes(clientUser.username.toLowerCase()))) {

				if(message.author.id === clientUser.id) return;

				// Do not reply to messages that are replying to me if I posted a link
				if(message.type === MessageType.Reply && message.reference?.messageId) {
					const repliedTo = await message.channel.messages.fetch(message.reference.messageId);
					if(repliedTo.content.toLowerCase().includes("https://") && repliedTo.author.id === clientUser.id) return;
				}

				// for random across multiple servers
				// const emoji = Discord.Client.guilds.cache.random().emojis.cache.random();

				// for random from this server

				const emoji = message.guild.emojis.cache.random();

				if(Math.random() > 0.45) {

					if(!emoji) return;
					await message.react(emoji);

				} else {

					const commentString = discord.ResponseConfig[Math.floor(Math.random()*discord.ResponseConfig.length)];

					let comment:string;
					// comment order
					if(Math.random() < 0.5) {
						comment =  `${commentString.response} ${emoji ? emoji : ""}`;
					} else {
						comment = `${emoji ? emoji : ""} ${commentString.response}`;
					}

					if(Math.random() < 0.66) {
						await message.reply(comment);
					} else {
						await (message.channel as TextChannel).send(comment);
					}

				}

			}

			//
			// DEFUNCT EUROBOT BRAIN RESPONSES
			//

			// // EU flag React [loveEU]
			// if(message.content.toLowerCase().includes("🇪🇺")) {

			// 	if(message.author.id === discord.Client.user.id) return;

			// 	const emoji = message.guild.emojis.cache.random();
			// 	message.react(emoji);

			// 	return;

			// }

			// // keyword react
			// if(message.content.toLowerCase().includes("uschi") || message.content.toLowerCase().includes("metsola") || message.content.toLowerCase().includes("costa")) {

			// 	if(message.author.id === discord.Client.user.id) return;

			// 	const emoji = message.guild.emojis.cache.random();
			// 	message.react(emoji);

			// 	return;

			// }

			// // FREUDE React
			// if(message.content.toLowerCase().match(/freude[!?]*$/gm)) {

			// 	if(message.author.id === discord.Client.user.id) return;

			// 	const emoji = message.guild.emojis.cache.random();
			// 	await (message.channel as TextChannel).send(`SCHÖNER ${emoji}`);

			// 	return;

			// }

			// // GOTTERFUNKEN React
			// if(message.content.toLowerCase().endsWith("gotterfunken") || message.content.toLowerCase().endsWith("götterfunken")) {

			// 	if(message.author.id === discord.Client.user.id) return;

			// 	const emoji = message.guild.emojis.cache.random();
			// 	await (message.channel as TextChannel).send(`TOCHTER ${emoji}`);

			// 	return;

			// }

			// // GOTTERFUNKEN React
			// if(message.content === "AUS") {

			// 	if(message.author.id === discord.Client.user.id) return;

			// 	const emoji = message.guild.emojis.cache.random();
			// 	const emoji2 = message.guild.emojis.cache.random();

			// 	await (message.channel as TextChannel).send(`ELYSIUM ${emoji}`);
			// 	await (message.channel as TextChannel).send(`${emoji2}`);

			// 	return;

			// }

		}

		return;

	},

};
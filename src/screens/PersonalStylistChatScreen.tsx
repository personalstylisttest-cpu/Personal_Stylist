import React, { useState, useRef, useEffect } from 'react';
import { 
    View, Text, TextInput, TouchableOpacity, StyleSheet, FlatList, Image, KeyboardAvoidingView, Platform, Alert, ScrollView 
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUser } from '@/context/AuthUserContext';
import { MLService } from '@/ml';
import { GptChatbotService } from '@/services/gptChatbot';
import { supabase } from '@/config/supabase';
import { wardrobePhotoService } from '@/services/database';
import * as ImagePicker from 'expo-image-picker';

interface ChatMessage {
    id: string;
    text: string;
    isUser: boolean;
    timestamp: Date;
    recommendations?: any[];
    fashionTip?: {
        category: string;
        tip: string;
        explanation: string;
    };
    outfitSuggestion?: {
        occasion: string;
        items: string[];
        tips: string[];
    };
    messageType?: 'wardrobe_suggestion' | 'database_suggestion' | 'fashion_advice' | 'outfit_guide' | 'general';
}

export default function PersonalStylistChatScreen() {
    const { authState, addFeedback, addToWardrobe, wardrobe, feedback } = useUser();
    const profile = authState.user;
    const DEFAULT_WELCOME_MESSAGE: ChatMessage = {
        id: '1',
        text: "Hi! I'm your personal outfit assistant. I can help you create perfect outfits from your wardrobe for any occasion. Tell me where you're going and I'll suggest the best outfit from your collection!",
        isUser: false,
        timestamp: new Date()
    };

    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [inputText, setInputText] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const flatListRef = useRef<FlatList>(null);

    useEffect(() => {
        const t = setTimeout(() => {
            try {
                flatListRef.current?.scrollToEnd({ animated: true } as any);
            } catch (e) {
                flatListRef.current?.scrollToOffset?.({ offset: 999999, animated: true } as any);
            }
        }, 120);
        return () => clearTimeout(t);
    }, [messages]);

    useEffect(() => {
        const loadInitialData = async () => {
            if (!profile?.id) {
                setMessages([DEFAULT_WELCOME_MESSAGE]);
                return;
            }
            try {
                const { data, error } = await supabase
                    .from('chat_messages')
                    .select('*')
                    .eq('user_id', profile.id)
                    .order('timestamp', { ascending: true });
                if (error || !data || data.length === 0) {
                    setMessages([DEFAULT_WELCOME_MESSAGE]);
                    return;
                }
                const hydrated = await Promise.all(data.map(async (msg: any) => {
                    if (!msg.is_user && Array.isArray(msg.suggested_item_ids) && msg.suggested_item_ids.length > 0) {
                        const recommendations = await Promise.all(msg.suggested_item_ids.map(async (id: string) => {
                            try {
                                const extracted = await wardrobePhotoService.getExtractedItemByCompositeId(id);
                                let image = extracted?.cropped_url || extracted?.image_url || extracted?.extracted_image_url || null;
                                if (image && typeof image === 'string') {
                                    if (image.startsWith('http://') || image.startsWith('https://')) {
                                    } else if (!image.startsWith('data:')) {
                                        if (image.includes('base64,')) {
                                            image = 'data:image/png;' + image.substring(image.indexOf('base64,'));
                                        } else {
                                            image = `data:image/png;base64,${image}`;
                                        }
                                    }
                                }
                                return { id, image, meta: extracted };
                            } catch {
                                return { id, image: null, meta: null };
                            }
                        }));
                        return {
                            id: msg.id,
                            text: msg.text,
                            isUser: false,
                            timestamp: new Date(msg.timestamp),
                            recommendations,
                            fashionTip: msg.fashion_tip,
                            outfitSuggestion: msg.outfit_suggestion,
                            messageType: msg.message_type
                        };
                    }
                    return {
                        id: msg.id,
                        text: msg.text,
                        isUser: !!msg.is_user,
                        timestamp: new Date(msg.timestamp),
                        recommendations: undefined,
                        fashionTip: msg.fashion_tip,
                        outfitSuggestion: msg.outfit_suggestion,
                        messageType: msg.message_type
                    };
                }));
                setMessages(hydrated);
            } catch (e) {
                setMessages([DEFAULT_WELCOME_MESSAGE]);
            }
        };
        loadInitialData();
    }, [profile?.id]);

    const formatTime = (d: Date) => {
        try {
            return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        } catch (e) {
            return '';
        }
    };

    const addMessage = async (text: string, isUser: boolean, suggested_item_ids?: string[], recommendations?: any[], fashionTip?: any, outfitSuggestion?: any, messageType?: string, id?: string) => {
        const tempId = id || Date.now().toString();
        const newMessage: ChatMessage = {
            id: tempId,
            text,
            isUser,
            timestamp: new Date(),
            recommendations,
            fashionTip,
            outfitSuggestion,
            messageType: messageType as any
        };
        setMessages(prev => [...prev, newMessage]);
        if (profile?.id) {
            const { error } = await supabase.from('chat_messages').insert([
                {
                    user_id: profile.id,
                    is_user: isUser,
                    text,
                    suggested_item_ids: suggested_item_ids || null,
                    fashion_tip: fashionTip || null,
                    outfit_suggestion: outfitSuggestion || null,
                    message_type: messageType || null,
                    timestamp: newMessage.timestamp.toISOString(),
                }
            ]);
            if (error) {
                console.error('Supabase chat_messages insert error:', error);
            }
        }
    };

    const simulateTyping = async (response: string, recommendations?: any[], fashionTip?: any, outfitSuggestion?: any, messageType?: string) => {
        setIsTyping(true);
        await new Promise(resolve => setTimeout(resolve, 1500));
        addMessage(response, false, recommendations, fashionTip, outfitSuggestion, messageType);
        setIsTyping(false);
    };

    const handleSendMessage = async () => {
        if (!inputText.trim()) return;
        const userMessage = inputText.trim();
        const messagePairId = Date.now().toString();
        await addMessage(userMessage, true, undefined, undefined, undefined, undefined, undefined, undefined);
        setMessages(prev => [...prev, {
            id: messagePairId + '_ai',
            text: '...',
            isUser: false,
            timestamp: new Date(),
        }]);
        setInputText('');
        processUserMessage(userMessage, messagePairId + '_ai');
    };

    const processUserMessage = async (message: string, aiMessageId: string) => {
        if (!profile) return;
        try {
            const previousMessages = messages
                .slice(-11, -1)
                .map(m => ({ isUser: m.isUser, text: m.text }));
            const response = await GptChatbotService.processMessage(
                message,
                profile,
                wardrobe,
                feedback,
                previousMessages
            );
            let recommendations = undefined;
            let suggested_item_ids = undefined;
            if (response.suggestions && response.suggestions.length > 0) {
                recommendations = response.suggestions.map((item: any) => ({
                    id: item.id,
                    brand: item.meta?.brand || item.brand || 'Unknown',
                    category: item.meta?.category || item.category || 'dress',
                    price: item.meta?.price || item.price || 0,
                    style: item.meta?.style || item.style || 'casual',
                    fit: item.meta?.fit || item.fit || 'regular',
                    image: item.image || (item.meta && (item.meta.image_url || item.meta.cropped_url)) || '👗',
                    reasons: [item.meta?.reason || item.reason || `${item.meta?.style || item.style} style`, `₹${item.meta?.price || item.price}`, item.meta?.color || item.color]
                }));
                suggested_item_ids = response.suggestions.map((item: any) => item.id);
            }
            setIsTyping(false);
            if (profile?.id) {
                const { error } = await supabase.from('chat_messages').insert([
                    {
                        user_id: profile.id,
                        is_user: false,
                        text: response.text,
                        suggested_item_ids: suggested_item_ids || null,
                        fashion_tip: response.fashionTip || null,
                        outfit_suggestion: response.outfitSuggestion || null,
                        message_type: response.type || null,
                        timestamp: new Date().toISOString(),
                    }
                ]);
                if (error) {
                    console.error('Supabase chat_messages insert error (AI):', error);
                }
            }
            if (profile?.id) {
                try {
                    const { data, error } = await supabase
                        .from('chat_messages')
                        .select('*')
                        .eq('user_id', profile.id)
                        .order('timestamp', { ascending: true });
                    if (!error && data && data.length > 0) {
                        const hydrated = await Promise.all(data.map(async (msg: any) => {
                            if (!msg.is_user && Array.isArray(msg.suggested_item_ids) && msg.suggested_item_ids.length > 0) {
                                const recommendations = await Promise.all(msg.suggested_item_ids.map(async (id: string) => {
                                    try {
                                        const extracted = await wardrobePhotoService.getExtractedItemByCompositeId(id);
                                        let image = extracted?.cropped_url || extracted?.image_url || extracted?.extracted_image_url || null;
                                        if (image && typeof image === 'string') {
                                            if (image.startsWith('http://') || image.startsWith('https://')) {
                                            } else if (!image.startsWith('data:')) {
                                                if (image.includes('base64,')) {
                                                    image = 'data:image/png;' + image.substring(image.indexOf('base64,'));
                                                } else {
                                                    image = `data:image/png;base64,${image}`;
                                                }
                                            }
                                        }
                                        return { id, image, meta: extracted };
                                    } catch {
                                        return { id, image: null, meta: null };
                                    }
                                }));
                                return {
                                    id: msg.id,
                                    text: msg.text,
                                    isUser: false,
                                    timestamp: new Date(msg.timestamp),
                                    recommendations,
                                    fashionTip: msg.fashion_tip,
                                    outfitSuggestion: msg.outfit_suggestion,
                                    messageType: msg.message_type
                                };
                            }
                            return {
                                id: msg.id,
                                text: msg.text,
                                isUser: !!msg.is_user,
                                timestamp: new Date(msg.timestamp),
                                recommendations: undefined,
                                fashionTip: msg.fashion_tip,
                                outfitSuggestion: msg.outfit_suggestion,
                                messageType: msg.message_type
                            };
                        }));
                        setMessages(hydrated);
                    }
                } catch (e) {}
            }
        } catch (error) {
            console.error('Error processing message:', error);
            setMessages(prev => prev.map(msg =>
                msg.id === aiMessageId
                    ? {
                        id: aiMessageId,
                        text: "I'm having trouble processing your request right now. Please try again in a moment.",
                        isUser: false,
                        timestamp: new Date(),
                        recommendations: undefined,
                        fashionTip: undefined,
                        outfitSuggestion: undefined,
                        messageType: undefined
                    }
                    : msg
            ));
            if (profile?.id) {
                const { error } = await supabase.from('chat_messages').insert([
                    {
                        user_id: profile.id,
                        is_user: false,
                        text: "I'm having trouble processing your request right now. Please try again in a moment.",
                        suggested_item_ids: null,
                        fashion_tip: null,
                        outfit_suggestion: null,
                        message_type: null,
                        timestamp: new Date().toISOString(),
                    }
                ]);
                if (error) {
                    console.error('Supabase chat_messages insert error (AI fail):', error);
                }
            }
            setIsTyping(false);
        }
    };

    const handleUploadPhotos = async () => {
        const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (permissionResult.granted === false) {
            Alert.alert("Permission Required", "Permission to access camera roll is required!");
            return;
        }
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsMultipleSelection: true,
            quality: 0.8,
        });
        if (!result.canceled && result.assets.length > 0) {
            const uploadedCount = result.assets.length;
            addMessage(`I uploaded ${uploadedCount} photos from my wardrobe`, true);
            for (let i = 0; i < uploadedCount; i++) {
                addToWardrobe(`uploaded_item_${Date.now()}_${i}`);
            }
            simulateTyping(`Excellent! I've added ${uploadedCount} items to your digital wardrobe. Now I can provide much better recommendations based on your style. Would you like to see some personalized dress suggestions?`);
        }
    };
    const clearChatHistory = async () => {
        try {
            setMessages([DEFAULT_WELCOME_MESSAGE]);
        } catch (e) {}
    };
    const scrollToBottom = (delay = 80) => {
        // ensure UI finished layout and images have loaded
        setTimeout(() => {
            try {
                flatListRef.current?.scrollToEnd({ animated: true } as any);
            } catch (e) {
                flatListRef.current?.scrollToOffset?.({ offset: 999999, animated: true } as any);
            }
        }, delay);
    };
    const renderMessage = ({ item, index }: { item: ChatMessage, index: number }) => (
        <View onLayout={() => {
            if (index === messages.length - 1) {
                scrollToBottom(120);
            }
        }} style={[styles.messageContainer, item.isUser ? styles.userMessage : styles.botMessage]}>
            <View style={[styles.messageBubble, item.isUser ? styles.userBubble : styles.botBubble]}>
                <Text style={[styles.messageText, item.isUser ? styles.userText : styles.botText]}>
                    {item.text}
                </Text>
                <Text style={styles.messageTime}>{formatTime(item.timestamp)}</Text>
                {item.fashionTip && (
                    <View style={styles.fashionTipContainer}>
                        <Text style={styles.fashionTipTitle}>💡 {item.fashionTip.category} Tip</Text>
                        <Text style={styles.fashionTipText}>{item.fashionTip.tip}</Text>
                        <Text style={styles.fashionTipExplanation}>{item.fashionTip.explanation}</Text>
                    </View>
                )}
            </View>
            {item.recommendations && item.recommendations.length > 0 && (
                <View style={styles.recommendationsWrapper}>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.recommendationScroll}>
                        {item.recommendations.map((rec, recIndex) => (
                            <View key={rec?.id ? String(rec.id) : `rec-${recIndex}` } style={styles.recommendationCard}>
                                <View style={styles.cardImageWrap}>
                                    {rec.image && (typeof rec.image === 'string') && (rec.image.startsWith('http') || rec.image.startsWith('data:')) ? (
                                        <Image source={{ uri: rec.image }} style={styles.cardImage} onLoad={() => scrollToBottom(160)} onLoadEnd={() => scrollToBottom(200)} />
                                    ) : (
                                        <Text style={styles.dressImageText}>{rec.image || '👗'}</Text>
                                    )}
                                </View>
                                <Text style={styles.dressBrand}>{rec.brand || rec.meta?.gpt_name || 'Unknown'}</Text>
                                <Text style={styles.dressCategory}>{rec.category || rec.meta?.category || ''}</Text>
                                {rec.price ? <Text style={styles.dressPrice}>₹{rec.price}</Text> : null}
                            </View>
                        ))}
                    </ScrollView>
                </View>
            )}
        </View>
    );
    if (!profile) {
        return (
            <SafeAreaView style={styles.container}>
                <View style={styles.center}> 
                    <Text style={styles.errorText}>Please complete onboarding first.</Text>
                </View>
            </SafeAreaView>
        );
    }
    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.headerSubBar}>
                <View style={styles.headerLeft}>
                    <Text style={styles.headerSubtitle}>online • Personal Stylist</Text>
                </View>
                <View style={styles.headerRight}>
                    <TouchableOpacity style={styles.deleteChatButton} onPress={clearChatHistory}>
                        <Text style={styles.deleteChatButtonText}>🗑️</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.avatar} onPress={() => { /* open profile */ }}>
                        <Text style={styles.avatarInitial}>{(profile && ((profile as any).email || (profile as any).id)) ? String((profile as any).email || (profile as any).id).charAt(0).toUpperCase() : 'U'}</Text>
                    </TouchableOpacity>
                </View>
            </View>
            <KeyboardAvoidingView 
                style={styles.chatContainer} 
                behavior={'padding'}
                keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 80}
            >
                <FlatList
                    ref={flatListRef}
                    data={messages}
                    renderItem={renderMessage}
                    keyExtractor={(item) => item.id}
                    style={styles.messagesList}
                    onContentSizeChange={() => setTimeout(() => {
                        try {
                            flatListRef.current?.scrollToEnd({ animated: true } as any);
                        } catch (e) {
                            flatListRef.current?.scrollToOffset?.({ offset: 999999, animated: true } as any);
                        }
                    }, 100)}
                    contentContainerStyle={{ paddingBottom: 260 }}
                    removeClippedSubviews={false}
                    keyboardShouldPersistTaps={'handled'}
                    keyboardDismissMode={'on-drag'}
                    nestedScrollEnabled={true}
                    onLayout={() => setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true } as any), 80)}
                    ListFooterComponent={() => 
                        isTyping ? (
                            <View style={styles.typingContainer}>
                                <Text style={styles.typingText}>Style Assistant is typing...</Text>
                            </View>
                        ) : null
                    }
                />
                <View style={styles.inputContainer}>
                    <TouchableOpacity style={styles.uploadButton} onPress={handleUploadPhotos}>
                        <Text style={styles.uploadButtonText}>📷</Text>
                    </TouchableOpacity>
                    <TextInput
                        style={styles.textInput}
                        value={inputText}
                        onChangeText={setInputText}
                        placeholder="Tell me where you're going for outfit suggestions..."
                        placeholderTextColor="#999"
                        multiline
                        maxLength={500}
                    />
                    <TouchableOpacity 
                        style={[styles.sendButton, !inputText.trim() && styles.sendButtonDisabled]} 
                        onPress={handleSendMessage}
                        disabled={!inputText.trim()}
                    >
                        <Text style={styles.sendButtonText}>➤</Text>
                    </TouchableOpacity>
                </View>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#f8f9fa',
    },
    headerSubBar: {
        backgroundColor: '#fff',
        paddingHorizontal: 20,
        paddingVertical: 10,
        borderBottomWidth: 1,
        borderBottomColor: '#e9ecef',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    headerLeft: {
        flexDirection: 'column',
        justifyContent: 'center',
    },
    headerRight: {
        justifyContent: 'center',
        alignItems: 'center',
        flexDirection: 'row',
    },
    headerSubtitle: {
        fontSize: 14,
        color: '#6c757d',
        marginTop: 4,
    },
    chatContainer: {
        flex: 1,
    },
    messagesList: {
        flex: 1,
        paddingHorizontal: 16,
    },
    messageContainer: {
        marginVertical: 8,
    },
    userMessage: {
        alignItems: 'flex-end',
    },
    botMessage: {
        alignItems: 'flex-start',
    },
    messageBubble: {
        maxWidth: '78%',
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: 14,
        overflow: 'visible',
    },
    userBubble: {
        backgroundColor: '#DCF8C6',
        borderBottomRightRadius: 6,
        borderTopRightRadius: 14,
        borderTopLeftRadius: 14,
        borderBottomLeftRadius: 6,
    },
    botBubble: {
        backgroundColor: '#ffffff',
        borderBottomLeftRadius: 6,
        borderTopLeftRadius: 14,
        borderTopRightRadius: 14,
        borderBottomRightRadius: 6,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.06,
        shadowRadius: 3,
        elevation: 1,
    },
    messageText: {
        fontSize: 16,
        lineHeight: 22,
    },
    userText: {
        color: 'black',
    },
    botText: {
        color: '#212529',
    },
    recommendationsWrapper: {
        height: 150,
        marginTop: 10,
        paddingLeft: 12,
    },
    recommendationScroll: {
        alignItems: 'center',
        paddingRight: 12,
    },
    recommendationCard: {
        backgroundColor: '#fff',
        borderRadius: 12,
        padding: 8,
        marginRight: 12,
        width: 150,
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        elevation: 2,
        borderWidth: 0.5,
        borderColor: '#f0f0f0',
    },
    cardImageWrap: {
        width: 100,
        height: 100,
        borderRadius: 10,
        overflow: 'hidden',
        backgroundColor: '#f6f6f6',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 8,
    },
    cardImage: {
        width: '100%',
        height: '100%',
        resizeMode: 'cover',
    },
    dressImageText: {
        fontSize: 32,
    },
    dressBrand: {
        fontSize: 12,
        fontWeight: '600',
        color: '#212529',
        textAlign: 'center',
    },
    dressCategory: {
        fontSize: 10,
        color: '#6c757d',
        textAlign: 'center',
        marginTop: 2,
    },
    dressPrice: {
        fontSize: 12,
        fontWeight: '600',
        color: '#28a745',
        marginTop: 4,
    },
    typingContainer: {
        paddingHorizontal: 16,
        paddingVertical: 12,
        alignItems: 'flex-start',
    },
    typingText: {
        color: '#6c757d',
        fontStyle: 'italic',
        fontSize: 14,
    },
    inputContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 8,
        backgroundColor: '#f2f3f5',
        borderTopWidth: 0,
        borderTopColor: '#e9ecef',
        paddingBottom: 18,
    },
    uploadButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 8,
    },
    uploadButtonText: {
        fontSize: 20,
    },
    textInput: {
        flex: 1,
        backgroundColor: '#fff',
        borderRadius: 20,
        paddingHorizontal: 14,
        paddingVertical: 10,
        fontSize: 16,
        maxHeight: 120,
        marginRight: 8,
        borderWidth: 0,
    },
    sendButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: '#25D366',
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.12,
        elevation: 2,
    },
    sendButtonDisabled: {
        backgroundColor: '#9be7b6',
    },
    sendButtonText: {
        color: '#fff',
        fontWeight: '700',
        fontSize: 16,
    },
    center: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    errorText: {
        fontSize: 16,
        color: '#6c757d',
        textAlign: 'center',
    },
    fashionTipContainer: {
        backgroundColor: '#f8f9fa',
        borderRadius: 8,
        padding: 12,
        marginTop: 8,
        borderLeftWidth: 4,
        borderLeftColor: '#ffc107',
    },
    fashionTipTitle: {
        fontSize: 14,
        fontWeight: '600',
        color: '#212529',
        marginBottom: 4,
    },
    fashionTipText: {
        fontSize: 13,
        fontWeight: '500',
        color: '#495057',
        marginBottom: 4,
    },
    fashionTipExplanation: {
        fontSize: 12,
        color: '#6c757d',
        lineHeight: 16,
    },
    avatar: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: '#007bff',
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.15,
        elevation: 3,
    },
    avatarInitial: {
        color: '#fff',
        fontWeight: '700',
        fontSize: 16,
    },
    messageTime: {
        fontSize: 11,
        color: '#8190a5',
        marginTop: 6,
        alignSelf: 'flex-end',
    },
    deleteChatButton: {
        marginRight: 12,
        padding: 8,
        borderRadius: 16,
        backgroundColor: '#f8d7da',
        alignItems: 'center',
        justifyContent: 'center',
    },
    deleteChatButtonText: {
        fontSize: 18,
        color: '#c82333',
    },
});

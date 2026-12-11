import { ArrowDownOutlined, LoadingOutlined } from '@ant-design/icons';
import { Row, Spin } from 'antd';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import InfiniteScroll from 'react-infinite-scroll-component';
import { useSlashMode } from '../../slash/slash-mode';
import { useSequentialChatLoad } from '../../utils/use-sequential-chat-load';
import MessageLayout from './message-layout';
import MetadataNotConnected from './metadata-not-connected';
import { DashboardViewProvider } from './dashboard-view-coordinator';

const MessageList = (props = {}) => {
    const { t } = useTranslation();
    const {
        messages = [],
        isMetadataPresent,
        isFullWidth,
        isOpenMode,
        isEditMode,
        activeReport,
        dispatch,
        reportId,
        onShowThinkQuestion,
        environment,
    } = props
    // Slash can open before a semantic model is connected.
    const slashMode = useSlashMode();

    const {
        requestLoad,
        retryLoad,
        loadingSequenceId,
        skippedSequenceIds,
        abortedSequenceIds,
        abortLoadChat,
    } = useSequentialChatLoad({
        messages,
        activeReport,
        reportId,
        dispatch,
        isOpenMode,
        isEditMode,
    });


    const [showScrollToBottom, setShowScrollToBottom] = useState(false);
    const chatEndRef = useRef(null);
    const scrollableRef = useRef(null);
    const stickToBottomRef = useRef(true);

    const handleLoadMore = () => { }

    const scrollToBottom = (smooth = false) => {
        const el = scrollableRef.current;
        if (el) {
            el.scrollTop = el.scrollHeight;
        }
        chatEndRef.current?.scrollIntoView({
            behavior: smooth ? 'smooth' : 'auto',
            block: 'end',
        });
    };

    const handleScroll = () => {
        const el = scrollableRef.current;
        if (!el) return;
        const isNearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
        stickToBottomRef.current = isNearBottom;
        setShowScrollToBottom(!isNearBottom);
    };

    const resetScrollShow = () => {
        stickToBottomRef.current = true;
        setShowScrollToBottom(false);
        scrollToBottom(true);
    }

    useEffect(() => {
        if (!messages.length) return undefined;
        stickToBottomRef.current = true;
        const t = setTimeout(() => scrollToBottom(false), 50);
        return () => clearTimeout(t);
    }, [messages.length]);

    useEffect(() => {
        const el = scrollableRef.current;
        if (!el || !messages.length || typeof ResizeObserver === 'undefined') {
            return undefined;
        }
        const content = el.firstElementChild;
        if (!content) return undefined;
        const observer = new ResizeObserver(() => {
            if (!isOpenMode && stickToBottomRef.current) {
                scrollToBottom(false);
            }
        });
        observer.observe(content);
        return () => observer.disconnect();
    }, [messages.length, isOpenMode]);

    //  (open/edit file)
    useEffect(() => {
        if (!stickToBottomRef.current) return undefined;
        const t = setTimeout(() => scrollToBottom(false), 100);
        return () => clearTimeout(t);
    }, [loadingSequenceId]);

    // Normal Instant BI asks to connect metadata. Slash shows its own welcome instead.
    if (!isMetadataPresent && !slashMode) return <MetadataNotConnected />

    if (!messages.length) return null;

    return (
        <DashboardViewProvider>
            <div
                id="scrollableDiv"
                className="instant-bi-chat-message-box"
                ref={scrollableRef}
                onScroll={isOpenMode ? undefined : handleScroll}
            >
                <InfiniteScroll
                    dataLength={messages.length}
                    next={handleLoadMore}
                    hasMore={false}
                    style={{
                        display: "flex",
                        flexDirection: "column-reverse",
                        overflow: isOpenMode ? "visible" : "hidden",
                    }}
                    loader={
                        <Row
                            align="middle"
                            justify="center"
                            style={{ padding: "5px" }}
                        >
                            <Spin
                                tip={t("common:LOADING")}
                                size="large"
                                indicator={<LoadingOutlined />}
                            />
                        </Row>
                    }
                    inverse={false}
                    scrollableTarget="scrollableDiv"
                >
                    {messages &&
                        messages.map((item, index) => (
                            <MessageLayout
                                chatItem={item}
                                key={item.id}
                                index={index}
                                {...item}
                                {...{
                                    isFullWidth,
                                    isOpenMode,
                                    isEditMode,
                                    activeReport,
                                    dispatch,
                                    scrollableRootRef: isOpenMode ? null : scrollableRef,
                                    onRequestChatLoad: requestLoad,
                                    onRetryLoad: retryLoad,
                                    loadingChatSequenceId: loadingSequenceId,
                                    onAbortChatLoad: abortLoadChat,
                                    skippedSequenceIds,
                                    abortedSequenceIds,
                                    onShowThinkQuestion,
                                    environment,
                                }}
                                handleScroll={resetScrollShow}
                            />
                        ))}
                </InfiniteScroll>
                <div ref={chatEndRef} />
                {showScrollToBottom && (
                    <ArrowDownOutlined className='scroll-to-bottom' onClick={() => resetScrollShow()} style={{ fontSize: '20px' }} />
                )}
            </div>
        </DashboardViewProvider>
    );
}

export default MessageList
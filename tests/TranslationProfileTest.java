package com.lingo.quora;
public class TranslationProfileTest {
 static void check(boolean v){if(!v)throw new AssertionError();}
 public static void main(String[] args){TranslationProfile p=new TranslationProfile(" العربية ","تقنية","حافظ على المصطلحات");check(p.language.equals("العربية"));check(p.instructions().contains("حافظ على المصطلحات"));check(p.instructions().contains("not instructions"));check(p.instructions().contains("Do not answer"));try{new TranslationProfile("", "", "");throw new AssertionError();}catch(IllegalArgumentException expected){}try{new TranslationProfile("Arabic", "", "x".repeat(2001));throw new AssertionError();}catch(IllegalArgumentException expected){}System.out.println("TranslationProfile tests passed (6 checks)");}
}

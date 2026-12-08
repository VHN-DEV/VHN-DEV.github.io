// Focused, bounded native research. No target execution or original-byte edits.
// SPDX-License-Identifier: GPL-3.0-or-later
// @category Arkpedia.Research
import ghidra.app.script.GhidraScript;
import ghidra.app.cmd.disassemble.DisassembleCommand;
import ghidra.app.decompiler.DecompInterface;
import ghidra.app.decompiler.DecompileResults;
import ghidra.program.model.address.Address;
import ghidra.program.model.address.AddressSet;
import ghidra.program.model.listing.Function;
import ghidra.program.model.symbol.SourceType;
import ghidra.program.model.data.LongLongDataType;
import ghidra.program.model.data.IntegerDataType;
import ghidra.program.model.data.BooleanDataType;
import ghidra.program.model.data.VoidDataType;
import ghidra.framework.Application;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import com.google.gson.GsonBuilder;

public class ArkpediaCombat extends GhidraScript {
    private Address address(String value) {
        return currentProgram.getAddressFactory().getDefaultAddressSpace()
            .getAddress(Long.parseUnsignedLong(value.replace("0x", ""), 16));
    }
    public void run() throws Exception {
        String[] args = getScriptArgs();
        if (args.length != 2) throw new IllegalArgumentException("Expected plan.tsv output.json");
        List<String[]> rows = new ArrayList<>();
        for (String line : Files.readAllLines(Path.of(args[0]))) {
            if (!line.isBlank() && !line.startsWith("#")) rows.add(line.split("\t"));
        }
        // All names are analyst-applied labels derived from the static IL2CPP link.
        for (String[] row : rows) {
            createLabel(address(row[0]), row[1], true, SourceType.USER_DEFINED);
        }
        List<Function> functions = new ArrayList<>();
        for (String[] row : rows) {
            Address entry = address(row[0]);
            AddressSet body = new AddressSet();
            for (String range : row[2].split(",")) {
                String[] pair = range.split(":");
                body.add(address(pair[0]), address(pair[1]).subtract(1));
            }
            new DisassembleCommand(entry, body, true).applyTo(currentProgram, monitor);
            Function function = getFunctionAt(entry);
            if (function == null) function = currentProgram.getFunctionManager()
                .createFunction(row[1], entry, body, SourceType.USER_DEFINED);
            if (row.length > 3) {
                switch (row[3]) {
                    case "Torappu.FP": case "long": case "ulong":
                        function.setReturnType(LongLongDataType.dataType, SourceType.USER_DEFINED); break;
                    case "int": case "uint":
                        function.setReturnType(IntegerDataType.dataType, SourceType.USER_DEFINED); break;
                    case "bool":
                        function.setReturnType(BooleanDataType.dataType, SourceType.USER_DEFINED); break;
                    case "void":
                        function.setReturnType(VoidDataType.dataType, SourceType.USER_DEFINED); break;
                }
            }
            functions.add(function);
        }
        DecompInterface decompiler = new DecompInterface();
        decompiler.openProgram(currentProgram);
        List<Map<String,Object>> results = new ArrayList<>();
        try {
            for (int i = 0; i < functions.size(); i++) {
                monitor.checkCancelled();
                Function function = functions.get(i);
                DecompileResults result = decompiler.decompileFunction(function, 90, monitor);
                Map<String,Object> item = new LinkedHashMap<>();
                item.put("name", rows.get(i)[1]);
                item.put("address", rows.get(i)[0]);
                item.put("completed", result.decompileCompleted());
                item.put("error", result.getErrorMessage());
                item.put("pseudocode", result.getDecompiledFunction() == null ? null : result.getDecompiledFunction().getC());
                results.add(item);
                println("Arkpedia decompiled " + rows.get(i)[1] + ": " + result.decompileCompleted());
            }
        } finally { decompiler.dispose(); }
        Map<String,Object> report = new LinkedHashMap<>();
        report.put("producer", "Independent focused Ghidra headless pass; not REA MCP Evidence");
        report.put("ghidraVersion", Application.getApplicationVersion());
        report.put("analysis", "No global auto-analysis; only caller-selected bounded disassembly/function bodies");
        report.put("labelAuthority", "User-defined labels derived from static metadata/native linkage");
        report.put("typeAuthority", "User-defined scalar return hints from linked metadata; parameters/structures remain decompiler inferred");
        report.put("results", results);
        Files.writeString(Path.of(args[1]), new GsonBuilder().setPrettyPrinting().create().toJson(report));
    }
}
